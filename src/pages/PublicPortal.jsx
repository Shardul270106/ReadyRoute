import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  Activity,
  Ambulance,
  ArrowRight,
  Building2,
  Check,
  ChevronRight,
  Flame,
  HeartPulse,
  Hospital,
  LayoutDashboard,
  LocateFixed,
  MapPin,
  MessageSquare,
  Mic,
  Phone,
  RefreshCw,
  ShieldCheck,
  Siren,
  Sparkles,
  WifiOff,
  Wind,
} from 'lucide-react'
import { FirstAidCoach } from '../components/FirstAidCoach'
import { MumbaiOperationsMap } from '../components/MapWidgets'
import { SmsSimulatorModal } from '../components/SmsSimulatorModal'
import { useTrackedEmergency } from '../hooks/useTrackedEmergency'

const MUMBAI_QUICK_SPOTS = [
  { label: 'Dadar TT / Hindmata', lat: 19.0178, lng: 72.8478 },
  { label: 'Sion Circle', lat: 19.039, lng: 72.8619 },
  { label: 'Bandra West', lat: 19.0596, lng: 72.8295 },
  { label: 'Andheri West', lat: 19.1197, lng: 72.8464 },
  { label: 'Fort / CSMT', lat: 18.9398, lng: 72.8355 },
  { label: 'Chembur', lat: 19.0522, lng: 72.9005 },
]

const INCIDENT_TILES = [
  { id: 'ROAD_ACCIDENT', label: 'Accident', icon: Ambulance, tone: 'coral' },
  { id: 'CHEST_PAIN', label: 'Chest pain', icon: HeartPulse, tone: 'coral' },
  { id: 'BREATHING_DIFFICULTY', label: 'Breathing', icon: Wind, tone: 'teal' },
  { id: 'BURN', label: 'Burn', icon: Flame, tone: 'gold' },
  { id: 'PREGNANCY_EMERGENCY', label: 'Pregnancy', icon: HeartPulse, tone: 'blue' },
  { id: 'MEDICAL_ILLNESS', label: 'Illness', icon: Activity, tone: 'teal' },
  { id: 'OTHER_INJURY', label: 'Something else', icon: Siren, tone: 'slate' },
]

const newReportId = () => {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID()
  const bytes = new Uint8Array(16)
  globalThis.crypto.getRandomValues(bytes)
  return Array.from(bytes, (v) => v.toString(16).padStart(2, '0')).join('')
}

function buildCodedSms(report, refTag) {
  const codeMap = {
    ROAD_ACCIDENT: 'ACC',
    CHEST_PAIN: 'CHEST',
    BREATHING_DIFFICULTY: 'BREATH',
    BURN: 'BURN',
    PREGNANCY_EMERGENCY: 'PREG',
    MEDICAL_ILLNESS: 'ILL',
    OTHER_INJURY: 'OTHER',
  }
  const flags = [
    report.breathing === 'NO' ? 'NB' : '',
    report.responsiveness === 'Not responding' ? 'NR' : report.responsiveness === 'Responsive' ? 'OK' : 'UNK',
    report.heavyBleeding === 'YES' ? 'BL' : '',
  ].filter(Boolean).join('-')
  return `GH1|${codeMap[report.incidentType] || 'ACC'}|${report.patientCount}|${flags}|${Number(report.location.lat).toFixed(4)},${Number(report.location.lng).toFixed(4)}|${refTag}`
}

function sevenStepsFromRecord(record) {
  const status = record?.status || 'REPORTED'
  const hasAmb = Boolean(record?.ambulance || record?.assignedUnits?.length)
  const stepIndex =
    status === 'HANDOVER_CONFIRMED' || status === 'CLOSED' ? 7 :
    status === 'AT_HOSPITAL' ? 7 :
    status === 'PICKED_UP' ? 6 :
    status === 'AT_SCENE' ? 5 :
    status === 'EN_ROUTE' ? 4 :
    hasAmb ? 3 :
    status === 'DISPATCH_APPROVED' ? 2 : 1

  const labels = [
    'SOS received',
    'Confirmed by a dispatcher',
    'Ambulance assigned',
    'Ambulance on the way',
    'Crew with the patient',
    'Going to hospital',
    'With the hospital team',
  ]
  return labels.map((label, i) => ({
    num: i + 1,
    label,
    done: i + 1 < stepIndex || (i + 1 === 7 && ['AT_HOSPITAL', 'HANDOVER_CONFIRMED', 'CLOSED'].includes(status)),
    current: i + 1 === stepIndex && !['HANDOVER_CONFIRMED', 'CLOSED'].includes(status),
  }))
}

function readInitialOfflinePending() {
  const raw = localStorage.getItem('gh-pending-report')
  if (!raw) return null
  try {
    const saved = JSON.parse(raw)
    if (saved.expiresAt > Date.now()) return saved
    localStorage.removeItem('gh-pending-report')
    return null
  } catch {
    localStorage.removeItem('gh-pending-report')
    return null
  }
}

export function PublicPortal({ ctx, initialMode = 'LANDING' }) {
  const { t, lang, setLanguage, apiBase, signIn, bootstrap } = ctx
  const navigate = useNavigate()
  const [mode, setMode] = useState(initialMode) // LANDING | SOS_WIZARD | OFFLINE_QUEUE | TRACKING | FIRST_AID
  const [step, setStep] = useState(1)
  const [incidentType, setIncidentType] = useState('ROAD_ACCIDENT')
  const [patientCount, setPatientCount] = useState(1)
  const [breathing, setBreathing] = useState('YES')
  const [responsiveness, setResponsiveness] = useState('YES')
  const [heavyBleeding, setHeavyBleeding] = useState('NO')
  const [notes, setNotes] = useState('')
  const [coords, setCoords] = useState([19.0178, 72.8478])
  const [accuracyM, setAccuracyM] = useState(null)
  const [locationSource, setLocationSource] = useState('MAP_PIN')
  const [simulateOffline, setSimulateOffline] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [tracking, setTracking] = useState(null)
  const [offlinePending, setOfflinePending] = useState(readInitialOfflinePending)
  const [smsModalOpen, setSmsModalOpen] = useState(false)
  const [smsPresetText, setSmsPresetText] = useState('')
  const [selectedUnit, setSelectedUnit] = useState('')
  const [selectedHospital, setSelectedHospital] = useState('')
  const [listening, setListening] = useState(false)

  // Auto-flush any queued offline SOS when online
  useEffect(() => {
    const flush = async () => {
      if (!navigator.onLine || simulateOffline) return
      const curRaw = localStorage.getItem('gh-pending-report')
      if (!curRaw) return
      try {
        const pending = JSON.parse(curRaw)
        if (pending.expiresAt <= Date.now()) {
          localStorage.removeItem('gh-pending-report')
          setOfflinePending(null)
          return
        }
        const res = await fetch(apiBase + '/api/public/emergencies', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...pending.report, channel: 'OFFLINE_QUEUE' }),
        })
        if (!res.ok) return
        const data = await res.json()
        localStorage.removeItem('gh-pending-report')
        setOfflinePending(null)
        setTracking(data)
        setMode('TRACKING')
      } catch {
        /* keep queued */
      }
    }
    window.addEventListener('online', flush)
    const timer = window.setInterval(flush, 10000)
    return () => { window.removeEventListener('online', flush); window.clearInterval(timer) }
  }, [apiBase, simulateOffline])

  const detectGps = () => {
    if (!navigator.geolocation) return
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords([pos.coords.latitude, pos.coords.longitude])
        setAccuracyM(Math.round(pos.coords.accuracy || 0))
        setLocationSource('GPS')
      },
      () => {},
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  const startVoiceDictation = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SR) {
      setError('Voice dictation is not supported in this browser; please type details below.')
      return
    }
    const rec = new SR()
    rec.lang = lang === 'hi' ? 'hi-IN' : lang === 'mr' ? 'mr-IN' : 'en-IN'
    rec.onstart = () => setListening(true)
    rec.onend = () => setListening(false)
    rec.onresult = (event) => {
      const spoken = event.results?.[0]?.[0]?.transcript || ''
      setNotes((prev) => (prev ? prev + ' ' + spoken : spoken))
    }
    rec.start()
  }

  const submitSos = async () => {
    setError('')
    setSending(true)
    const respText = responsiveness === 'NO' ? 'Not responding' : responsiveness === 'UNSURE' ? 'Not sure' : 'Responsive'
    const report = {
      clientReportId: newReportId(),
      incidentType,
      patientCount: Number(patientCount) || 1,
      breathing,
      responsiveness: respText,
      heavyBleeding,
      notes,
      location: { lat: coords[0], lng: coords[1] },
      locationSource,
      channel: 'APP',
    }

    try {
      if (simulateOffline || !navigator.onLine) {
        throw new TypeError('Offline')
      }
      const res = await fetch(apiBase + '/api/public/emergencies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(report),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Could not send SOS')
      setTracking(data)
      setMode('TRACKING')
    } catch (err) {
      if (simulateOffline || !navigator.onLine || err instanceof TypeError) {
        const localId = 'GH-OFF-' + report.clientReportId.slice(0, 5).toUpperCase()
        const codedSms = buildCodedSms(report, '#' + localId)
        const pending = {
          localId,
          codedSms,
          report,
          expiresAt: Date.now() + 2 * 60 * 60 * 1000,
        }
        localStorage.setItem('gh-pending-report', JSON.stringify(pending))
        setOfflinePending(pending)
        setMode('OFFLINE_QUEUE')
      } else {
        setError(err.message)
      }
    } finally {
      setSending(false)
    }
  }

  const retryQueuedNow = async () => {
    if (!offlinePending) return
    setSimulateOffline(false)
    setSending(true)
    setError('')
    try {
      const res = await fetch(apiBase + '/api/public/emergencies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...offlinePending.report, channel: 'OFFLINE_QUEUE' }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Retry failed')
      localStorage.removeItem('gh-pending-report')
      setOfflinePending(null)
      setTracking(data)
      setMode('TRACKING')
    } catch (err) {
      setError('Still offline or server unreachable: ' + err.message)
    } finally {
      setSending(false)
    }
  }

  const handleStaffJump = async (role, extra = {}) => {
    try {
      const path = await signIn(role, extra)
      navigate(path)
    } catch (err) {
      setError(err.message)
    }
  }

  const { record: liveRecord } = useTrackedEmergency(
    tracking?.emergencyId,
    tracking?.trackingToken,
    apiBase,
  )
  const activeTrack = liveRecord || tracking

  const standDownSos = async () => {
    if (!tracking?.emergencyId || !tracking?.trackingToken) return
    await fetch(`${apiBase}/api/public/emergencies/${tracking.emergencyId}/standdown?token=${encodeURIComponent(tracking.trackingToken)}`, {
      method: 'POST',
    })
    setTracking(null)
    setMode('LANDING')
    setStep(1)
  }

  return (
    <div className="gh-public-shell">
      <div className="gh-proto-strip">
        <span><ShieldCheck size={13} /> {t.prototypeBanner}</span>
        <div className="gh-proto-controls">
          <button
            type="button"
            className={'offline-toggle ' + (simulateOffline ? 'active' : '')}
            onClick={() => setSimulateOffline((v) => !v)}
            title="Toggle simulated offline mode to test coded SMS & offline queue"
          >
            <WifiOff size={12} /> {simulateOffline ? 'Offline simulated ON' : 'Simulate offline'}
          </button>
        </div>
      </div>

      <header className="gh-topbar">
        <button type="button" className="gh-brand-btn" onClick={() => { setMode('LANDING'); setStep(1) }}>
          <span className="gh-logo-mark"><HeartPulse size={20} /></span>
          <span>
            <b>ReadyRoute</b>
            <small>{t.brandSub}</small>
          </span>
        </button>

        <div className="gh-topbar-actions">
          <div className="lang-pills">
            {['en', 'hi', 'mr'].map((c) => (
              <button key={c} type="button" className={'lang-pill ' + (lang === c ? 'active' : '')} onClick={() => setLanguage(c)}>
                {c === 'en' ? 'EN' : c === 'hi' ? 'हिन्दी' : 'मराठी'}
              </button>
            ))}
          </div>
          <a className="call-108-pill" href="tel:108">
            <Phone size={14} /> {t.call108}
          </a>
        </div>
      </header>

      {mode === 'LANDING' && (
        <main className="gh-landing">
          <div className="gh-landing-grid">
            <section className="gh-hero-col">
              <span className="gh-kicker-pill">{t.heroBadge}</span>
              <h1>{t.heroTitle}</h1>
              <p className="gh-hero-sub">{t.heroSub}</p>

              <button
                type="button"
                className="gh-sos-cta"
                onClick={() => { detectGps(); setStep(1); setMode('SOS_WIZARD') }}
              >
                <span className="sos-star">*</span>
                <span>
                  <small>{t.needHelp}</small>
                  <b>{t.sendSosTitle}</b>
                  <em>{t.sendSosSub}</em>
                </span>
                <ChevronRight size={24} />
              </button>

              <div className="gh-quick-three">
                <button type="button" className="gh-quick-tile" onClick={() => setMode('FIRST_AID')}>
                  <span className="qt-icon teal"><HeartPulse size={20} /></span>
                  <b>{t.firstAid}</b>
                  <small>{t.firstAidSub}</small>
                </button>
                <a className="gh-quick-tile" href="tel:108">
                  <span className="qt-icon coral"><Phone size={20} /></span>
                  <b>{t.call108}</b>
                  <small>{t.callLineSub}</small>
                </a>
                <button type="button" className="gh-quick-tile" onClick={() => { setSmsPresetText('accident near dadar tt circle, 2 injured, not responding'); setSmsModalOpen(true) }}>
                  <span className="qt-icon gold"><MessageSquare size={20} /></span>
                  <b>{t.smsMode}</b>
                  <small>{t.smsModeSub}</small>
                </button>
              </div>
            </section>

            <aside className="gh-responder-card">
              <span className="rc-kicker">{t.staffSignIn}</span>
              <h2>{t.whoResponding}</h2>

              <button type="button" className="responder-row" onClick={() => handleStaffJump('COMMAND')}>
                <span className="rr-icon"><LayoutDashboard size={18} /></span>
                <span>
                  <b>{t.command}</b>
                  <small>Live Mumbai map, AI triage, MCI &amp; dispatch</small>
                </span>
                <ChevronRight size={17} />
              </button>

              <div className="responder-select-box">
                <div className="rsb-head">
                  <span className="rr-icon"><Ambulance size={18} /></span>
                  <div>
                    <b>{t.crew}</b>
                    <small>Assignments, status taps, ETA updates</small>
                  </div>
                </div>
                <select
                  aria-label="Choose ambulance unit"
                  value={selectedUnit}
                  onChange={(e) => {
                    const val = e.target.value
                    setSelectedUnit(val)
                    if (val) void handleStaffJump('CREW', { unitCode: val })
                  }}
                >
                  <option value="">Choose your Mumbai 108 unit…</option>
                  {(bootstrap?.fleet || []).map((u) => (
                    <option key={u.unitCode} value={u.unitCode}>
                      {u.unitCode} ({u.serviceLevel}) · {u.hub} [{u.status}]
                    </option>
                  ))}
                </select>
              </div>

              <div className="responder-select-box">
                <div className="rsb-head">
                  <span className="rr-icon"><Hospital size={18} /></span>
                  <div>
                    <b>{t.hospital}</b>
                    <small>Live capacity board &amp; ATMIST pre-alerts</small>
                  </div>
                </div>
                <select
                  aria-label="Choose Mumbai hospital"
                  value={selectedHospital}
                  onChange={(e) => {
                    const val = e.target.value
                    setSelectedHospital(val)
                    if (val) void handleStaffJump('HOSPITAL', { hospitalId: val })
                  }}
                >
                  <option value="">Choose your Mumbai hospital…</option>
                  {(bootstrap?.hospitals || []).map((h) => (
                    <option key={h.hospitalId} value={h.hospitalId}>
                      {h.name} (Ward {h.ward}) · {h.freeBeds} free
                    </option>
                  ))}
                </select>
              </div>

              <button type="button" className="responder-row" onClick={() => handleStaffJump('ADMIN')}>
                <span className="rr-icon"><Building2 size={18} /></span>
                <span>
                  <b>{t.admin}</b>
                  <small>KPIs, Mumbai blind spots, CSV/KML registry, audit</small>
                </span>
                <ChevronRight size={17} />
              </button>
            </aside>
          </div>

          <section className="gh-why-section">
            <h2>{t.whyTitle}</h2>
            <div className="gh-why-grid">
              <div className="why-card">
                <span className="wc-icon teal"><WifiOff size={18} /></span>
                <b>Works without internet</b>
                <p>App, then coded or plain-text SMS (EN/HI/MR), then an offline queue with spoken first aid.</p>
              </div>
              <div className="why-card">
                <span className="wc-icon teal"><Sparkles size={18} /></span>
                <b>AI suggests, humans decide</b>
                <p>Red-flag rules lock P1 immediately; AI can raise priority, never lower it.</p>
              </div>
              <div className="why-card">
                <span className="wc-icon teal"><Hospital size={18} /></span>
                <b>Right hospital, first time</b>
                <p>Live Mumbai CSV/KML hospitals, flood-aware routing, Time-to-Treatment score &amp; ATMIST pre-alert.</p>
              </div>
              <div className="why-card">
                <span className="wc-icon teal"><HeartPulse size={18} /></span>
                <b>First aid in EN, HI &amp; MR</b>
                <p>Step-by-step guidance read aloud with a 110/min CPR beat. Works offline.</p>
              </div>
            </div>
          </section>
        </main>
      )}

      {mode === 'FIRST_AID' && (
        <main className="gh-mobile-stage">
          <div className="stage-nav">
            <button type="button" className="text-back" onClick={() => setMode('LANDING')}>← Back to ReadyRoute</button>
          </div>
          <FirstAidCoach lang={lang} onChangeLang={setLanguage} t={t} />
        </main>
      )}

      {mode === 'SOS_WIZARD' && (
        <main className="gh-mobile-stage">
          <div className="wizard-top">
            <button type="button" className="text-back" onClick={() => (step > 1 ? setStep(step - 1) : setMode('LANDING'))}>
              ← {step > 1 ? 'Back' : 'Cancel'}
            </button>
            <span className="gps-pill">
              <LocateFixed size={13} />
              {locationSource === 'GPS' ? `Location found (±${accuracyM || 0}m)` : `${coords[0].toFixed(4)}, ${coords[1].toFixed(4)}`}
            </span>
          </div>

          <div className="wizard-progress">
            {[1, 2, 3].map((n) => (
              <span key={n} className={step >= n ? 'active' : ''} />
            ))}
          </div>

          {step === 1 && (
            <section className="wizard-card">
              <h2>{t.whatHappened}</h2>
              <p className="wizard-sub">{t.tapOne}</p>
              <div className="incident-tile-grid">
                {INCIDENT_TILES.map((item) => {
                  const Icon = item.icon
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={'incident-tile ' + (incidentType === item.id ? 'selected' : '')}
                      onClick={() => { setIncidentType(item.id); setStep(2) }}
                    >
                      <span className={'it-icon ' + item.tone}><Icon size={20} /></span>
                      <b>{item.label}</b>
                    </button>
                  )
                })}
              </div>

              <div className="wizard-location-box">
                <div className="wlb-head">
                  <b><MapPin size={14} /> Mumbai incident location</b>
                  <button type="button" className="outline-button" onClick={detectGps}><LocateFixed size={13} /> Use GPS</button>
                </div>
                <div className="quick-spots">
                  {MUMBAI_QUICK_SPOTS.map((spot) => (
                    <button
                      key={spot.label}
                      type="button"
                      className="spot-chip"
                      onClick={() => { setCoords([spot.lat, spot.lng]); setLocationSource('MUMBAI_PRESET') }}
                    >
                      {spot.label}
                    </button>
                  ))}
                </div>
                <MumbaiOperationsMap
                  coords={coords}
                  setCoords={(val) => { setCoords(val); setLocationSource('MAP_PIN') }}
                  className="wizard-map"
                />
              </div>
            </section>
          )}

          {step === 2 && (
            <section className="wizard-card">
              <h2>{t.howManyHurt}</h2>
              <p className="wizard-sub">{t.bestGuessFine}</p>
              <div className="count-tile-grid">
                {[1, 2, 3, 4, 5].map((num) => (
                  <button
                    key={num}
                    type="button"
                    className={'count-tile ' + (patientCount === num ? 'selected' : '')}
                    onClick={() => { setPatientCount(num); setStep(3) }}
                  >
                    {num}
                  </button>
                ))}
                <button
                  type="button"
                  className={'count-tile ' + (patientCount > 5 ? 'selected' : '')}
                  onClick={() => { setPatientCount(Math.max(6, patientCount)); setStep(3) }}
                >
                  5+
                </button>
              </div>
              {patientCount >= 5 && (
                <div className="mci-count-row">
                  <label>Exact estimated patients (triggers MCI coordinator):</label>
                  <input
                    type="number"
                    min="5"
                    max="99"
                    value={patientCount}
                    onChange={(e) => setPatientCount(Math.max(5, Math.min(99, Number(e.target.value) || 5)))}
                  />
                  <button type="button" className="primary-button" onClick={() => setStep(3)}>Continue <ArrowRight size={15} /></button>
                </div>
              )}
            </section>
          )}

          {step === 3 && (
            <section className="wizard-card">
              <h2>{t.worstHurt}</h2>
              <p className="wizard-sub">{t.worstHurtSub}</p>

              <div className="triage-q-card">
                <label>{t.breathingQ}</label>
                <div className="triage-3way">
                  {[['YES', t.yes], ['NO', t.no], ['NOT_SURE', t.notSure]].map(([val, lbl]) => (
                    <button key={val} type="button" className={(breathing === val ? (val === 'NO' ? 'danger' : 'selected') : '')} onClick={() => setBreathing(val)}>
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="triage-q-card">
                <label>{t.respondingQ}</label>
                <div className="triage-3way">
                  {[['YES', t.yes], ['NO', t.no], ['UNSURE', t.notSure]].map(([val, lbl]) => (
                    <button key={val} type="button" className={(responsiveness === val ? (val === 'NO' ? 'danger' : 'selected') : '')} onClick={() => setResponsiveness(val)}>
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="triage-q-card">
                <label>{t.bleedingQ}</label>
                <div className="triage-3way">
                  {[['YES', t.yes], ['NO', t.no], ['NOT_SURE', t.notSure]].map(([val, lbl]) => (
                    <button key={val} type="button" className={(heavyBleeding === val ? (val === 'YES' ? 'danger' : 'selected') : '')} onClick={() => setHeavyBleeding(val)}>
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="voice-note-box">
                <button type="button" className="voice-btn" onClick={startVoiceDictation}>
                  <Mic size={15} /> {listening ? 'Listening…' : 'Add details by voice or text (optional)'}
                </button>
                <input
                  type="text"
                  maxLength={200}
                  placeholder="Optional landmark or injury note (no patient names)"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              {error && <div className="inline-error">{error}</div>}
              <button type="button" className="send-sos-red-btn" disabled={sending} onClick={submitSos}>
                <Siren size={18} /> {sending ? t.sending : t.sendSosBtn}
              </button>
            </section>
          )}
        </main>
      )}

      {mode === 'OFFLINE_QUEUE' && offlinePending && (
        <main className="gh-mobile-stage">
          <div className="offline-alert-card">
            <div className="oac-head">
              <WifiOff size={20} />
              <div>
                <b>No internet connection</b>
                <p>Your SOS is saved on this phone and will send automatically as soon as it gets a connection. Meanwhile, send coded SMS or start first aid:</p>
              </div>
            </div>

            <button
              type="button"
              className="send-sms-now-btn"
              onClick={() => {
                setSmsPresetText(offlinePending.codedSms)
                setSmsModalOpen(true)
              }}
            >
              <MessageSquare size={16} /> Send by SMS now
            </button>
            <small className="sms-hint-sub">Sends only location &amp; severity (no extra charge)</small>
            <code className="coded-sms-box">{offlinePending.codedSms}</code>

            <button type="button" className="retry-net-btn" disabled={sending} onClick={retryQueuedNow}>
              <RefreshCw size={14} /> {sending ? 'Retrying…' : 'Try internet again'}
            </button>
            {error && <div className="inline-error">{error}</div>}
          </div>

          <FirstAidCoach
            lang={lang}
            onChangeLang={setLanguage}
            initialGuideId={offlinePending.report.breathing === 'NO' ? 'not_breathing' : 'recovery'}
            t={t}
          />
        </main>
      )}

      {mode === 'TRACKING' && activeTrack && (
        <main className="gh-tracker-stage">
          <div className="tracker-grid">
            <section className="tracker-card">
              <div className="tracker-banner">
                <span className="tb-check"><Check size={20} /></span>
                <div>
                  <b>{t.helpSent}</b>
                  <small>Reference {activeTrack.emergencyId}{activeTrack.mergedCount > 0 ? ` · ${activeTrack.mergedCount + 1} reports merged` : ''}</small>
                </div>
                <span className={'prio-pill ' + String(activeTrack.priority?.level || 'P1').toLowerCase()}>
                  {activeTrack.priority?.level || 'P1'}
                </span>
              </div>

              <div className="tracker-prio-line">
                Priority: <b>{activeTrack.priority?.label || 'Critical'}</b>
                {activeTrack.hospital?.name && <span> · Destination: <b>{activeTrack.hospital.name}</b></span>}
              </div>

              {activeTrack.redirectHistory?.length > 0 && (
                <div className="redirect-notice">
                  Destination updated automatically to <b>{activeTrack.hospital?.name}</b> ({activeTrack.redirectHistory[activeTrack.redirectHistory.length - 1].reason}).
                </div>
              )}

              <div className="seven-steps">
                {sevenStepsFromRecord(activeTrack).map((s) => (
                  <div key={s.num} className={'seven-step ' + (s.done ? 'done' : s.current ? 'current' : '')}>
                    <span className="ss-num">{s.done ? <Check size={12} /> : s.num}</span>
                    <b>{s.label}</b>
                    {s.current && <span className="ss-pulse" />}
                  </div>
                ))}
              </div>

              {activeTrack.ambulance && (
                <div className="tracker-eta-strip">
                  <Ambulance size={18} />
                  <div>
                    <b>{activeTrack.ambulance.unitCode}</b>
                    <small>{activeTrack.ambulance.locationProvenance === 'DEVICE_GPS' ? 'Crew device GPS' : 'Simulated live route'} · {activeTrack.ambulance.routeSource}</small>
                  </div>
                  <strong>{activeTrack.ambulance.etaRange ? `${activeTrack.ambulance.etaRange[0]}–${activeTrack.ambulance.etaRange[1]}` : activeTrack.ambulance.etaMinutes} min</strong>
                </div>
              )}

              <div className="tracker-map-box">
                <MumbaiOperationsMap
                  coords={activeTrack.ambulance?.location || activeTrack.location}
                  incidents={[{ emergencyId: activeTrack.emergencyId, location: activeTrack.location, patientCount: activeTrack.patientCount || 1, priority: activeTrack.priority, status: activeTrack.status }]}
                  ambulances={activeTrack.ambulance ? [{ ...activeTrack.ambulance, serviceLevel: activeTrack.ambulance.unitCode?.startsWith('ALS') ? 'ALS' : 'BLS', status: activeTrack.status }] : []}
                  hospitals={activeTrack.hospital?.location ? [{ hospitalId: activeTrack.hospital.hospitalId, name: activeTrack.hospital.name, lat: activeTrack.hospital.location.lat, lng: activeTrack.hospital.location.lng, acceptance: activeTrack.hospital.softHold ? 'ACCEPTING' : 'LIMITED' }] : []}
                  routes={activeTrack.ambulance?.route?.length > 1 ? [{ id: 'track-route', points: activeTrack.ambulance.route, color: '#524AE9' }] : []}
                  className="tracker-map"
                />
              </div>

              <div className="stand-down-wrap">
                <button type="button" className="text-danger-link" onClick={standDownSos}>
                  Help no longer needed? Stand down SOS
                </button>
              </div>
            </section>

            <section>
              <FirstAidCoach
                lang={lang}
                onChangeLang={setLanguage}
                initialGuideId={breathing === 'NO' ? 'not_breathing' : responsiveness === 'NO' ? 'recovery' : heavyBleeding === 'YES' ? 'bleeding' : 'burns'}
                t={t}
              />
            </section>
          </div>
        </main>
      )}

      <SmsSimulatorModal
        open={smsModalOpen}
        onClose={() => setSmsModalOpen(false)}
        apiBase={apiBase}
        initialText={smsPresetText}
        onDelivered={(data) => {
          if (data?.kind === 'SOS' && data.emergencyId) {
            localStorage.removeItem('gh-pending-report')
            setOfflinePending(null)
            setTracking(data)
            setSmsModalOpen(false)
            setMode('TRACKING')
          }
        }}
      />
    </div>
  )
}

export function TrackingStandalone({ ctx }) {
  const { id } = useParams()
  const loc = useLocation()
  const token = new URLSearchParams(loc.search).get('token') || ''
  const { record, error } = useTrackedEmergency(id, token, ctx.apiBase)
  if (error && !record) {
    return (
      <main className="gh-mobile-stage">
        <div className="inline-error">{error}</div>
        <Link to="/">← Back to ReadyRoute</Link>
      </main>
    )
  }
  return (
    <main className="gh-tracker-stage">
      <div className="gh-topbar">
        <Link to="/" className="gh-brand-btn">
          <span className="gh-logo-mark"><HeartPulse size={20} /></span>
          <span><b>ReadyRoute</b><small>Mumbai 108 Live Tracker</small></span>
        </Link>
        <a className="call-108-pill" href="tel:108"><Phone size={14} /> Call 108</a>
      </div>
      {record ? (
        <div className="tracker-grid">
          <section className="tracker-card">
            <div className="tracker-banner">
              <span className="tb-check"><Check size={20} /></span>
              <div><b>Help is being sent</b><small>Reference {record.emergencyId}</small></div>
              <span className={'prio-pill ' + String(record.priority?.level || 'P1').toLowerCase()}>{record.priority?.level}</span>
            </div>
            <div className="seven-steps">
              {sevenStepsFromRecord(record).map((s) => (
                <div key={s.num} className={'seven-step ' + (s.done ? 'done' : s.current ? 'current' : '')}>
                  <span className="ss-num">{s.done ? <Check size={12} /> : s.num}</span>
                  <b>{s.label}</b>
                </div>
              ))}
            </div>
            <MumbaiOperationsMap
              coords={record.ambulance?.location || record.location}
              incidents={[{ emergencyId: record.emergencyId, location: record.location, patientCount: record.patientCount || 1, priority: record.priority, status: record.status }]}
              ambulances={record.ambulance ? [{ ...record.ambulance, serviceLevel: 'ALS', status: record.status }] : []}
              hospitals={record.hospital?.location ? [{ hospitalId: record.hospital.hospitalId, name: record.hospital.name, lat: record.hospital.location.lat, lng: record.hospital.location.lng, acceptance: 'ACCEPTING' }] : []}
              routes={record.ambulance?.route?.length > 1 ? [{ id: 'track-route', points: record.ambulance.route, color: '#524AE9' }] : []}
              className="tracker-map"
            />
          </section>
          <FirstAidCoach lang={ctx.lang} onChangeLang={ctx.setLanguage} t={ctx.t} />
        </div>
      ) : (
        <div className="loading-page">Connecting to Mumbai 108 tracker…</div>
      )}
    </main>
  )
}
