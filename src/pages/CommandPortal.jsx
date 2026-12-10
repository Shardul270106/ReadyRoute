import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import {
  Ambulance,
  CloudRain,
  MessageSquare,
  PhoneCall,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react'
import { MumbaiOperationsMap } from '../components/MapWidgets'
import { SmsSimulatorModal } from '../components/SmsSimulatorModal'

const START_TAGS = ['IMMEDIATE', 'DELAYED', 'MINOR', 'DECEASED']

export function CommandPortal({ ctx }) {
  const { id: routeEmergencyId } = useParams()
  const { snapshot: s, session, api, apiBase, refresh, health } = ctx
  const [selectedId, setSelectedId] = useState(routeEmergencyId || null)
  const [candidates, setCandidates] = useState(null)
  const [selectedUnits, setSelectedUnits] = useState([])
  const [selectedHospitalId, setSelectedHospitalId] = useState('')
  const [advisory, setAdvisory] = useState(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [smsOpen, setSmsOpen] = useState(false)
  const [intakeOpen, setIntakeOpen] = useState(false)
  const [hazardOpen, setHazardOpen] = useState(false)
  const [intakeForm, setIntakeForm] = useState({
    incidentType: 'ROAD_ACCIDENT',
    patientCount: 2,
    breathing: 'YES',
    responsiveness: 'Not responding',
    heavyBleeding: 'NO',
    lat: 19.0178,
    lng: 72.8478,
    locationLabel: 'Dadar TT Circle, Mumbai',
  })

  const activeEmergencies = s.emergencies.filter((e) => !['HANDOVER_CONFIRMED', 'CLOSED', 'STOOD_DOWN'].includes(e.status))
  const current = activeEmergencies.find((e) => e.emergencyId === selectedId) || activeEmergencies[0] || s.emergencies[0]
  const hazardKey = (s.hazards || []).map((h) => h.active).join(',')
  const currentEmergencyId = current?.emergencyId
  const currentUpdatedAt = current?.updatedAt
  const currentHospitalId = current?.hospitalId
  const currentMciActive = current?.mciActive
  const currentPatientCount = current?.patientCount

  useEffect(() => {
    if (!currentEmergencyId) return undefined
    let cancelled = false
    api(`/api/command/emergencies/${currentEmergencyId}/candidates`, { token: session.token })
      .then((res) => {
        if (cancelled) return
        setCandidates(res)
        setSelectedHospitalId((selected) => {
          const shortlist = res.shortlist || []
          if (shortlist.some((candidate) => candidate.hospitalId === selected)) return selected
          if (shortlist.some((candidate) => candidate.hospitalId === currentHospitalId)) return currentHospitalId
          return shortlist[0]?.hospitalId || ''
        })
        const needCount = Math.min(res.fleet?.length || 1, currentMciActive ? Math.max(2, Math.ceil((currentPatientCount || 1) / 3)) : 1)
        setSelectedUnits((res.fleet || []).slice(0, needCount).map((u) => u.unitCode))
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [currentEmergencyId, currentUpdatedAt, currentHospitalId, currentMciActive, currentPatientCount, hazardKey, api, session.token])

  const activeCandidates = currentEmergencyId ? candidates : null

  const runAction = async (fn, okMsg) => {
    setBusy(true)
    setMessage('')
    try {
      const r = await fn()
      if (okMsg) setMessage(okMsg)
      await refresh()
      return r
    } catch (err) {
      setMessage(err.message)
      return null
    } finally {
      setBusy(false)
    }
  }

  const submit108Intake = (e) => {
    e.preventDefault()
    void runAction(async () => {
      const res = await api('/api/command/emergencies', {
        method: 'POST',
        token: session.token,
        body: JSON.stringify({
          ...intakeForm,
          location: { lat: Number(intakeForm.lat), lng: Number(intakeForm.lng) },
          autoDispatch: false,
        }),
      })
      setIntakeOpen(false)
      if (res?.emergency?.emergencyId) setSelectedId(res.emergency.emergencyId)
    }, '108 call intake logged and ranked in Matching Engine.')
  }

  const confirmPriority = (level) => runAction(
    () => api(`/api/command/emergencies/${current.emergencyId}/priority`, { method: 'POST', token: session.token, body: JSON.stringify({ level }) }),
    `Priority ${level} confirmed.`,
  )

  const toggleMci = (active) => runAction(
    () => api(`/api/command/emergencies/${current.emergencyId}/mci`, { method: 'POST', token: session.token, body: JSON.stringify({ active }) }),
    active ? 'Mass-casualty mode activated.' : 'Mass-casualty mode stood down.',
  )

  const tagPatient = (patientId, category) => runAction(
    () => api(`/api/command/emergencies/${current.emergencyId}/triage-tags`, { method: 'PATCH', token: session.token, body: JSON.stringify({ patientId, category }) }),
    null,
  )

  const dispatchSelected = () => runAction(
    () => api(`/api/command/emergencies/${current.emergencyId}/dispatch`, {
      method: 'POST',
      token: session.token,
      body: JSON.stringify({ hospitalId: selectedHospitalId, unitCodes: selectedUnits }),
    }),
    `Dispatched ${selectedUnits.join(', ')} and sent ATMIST pre-alert.`,
  )

  const askAdvisory = () => runAction(async () => {
    const res = await api(`/api/command/emergencies/${current.emergencyId}/advisory`, { method: 'POST', token: session.token, body: '{}' })
    setAdvisory(res.advisory)
  }, 'AI advisory added (read-only).')

  const triggerRedirect = () => runAction(
    () => api(`/api/command/emergencies/${current.emergencyId}/redirect`, {
      method: 'POST',
      token: session.token,
      body: JSON.stringify({ reason: 'Hospital readiness check failed on approach — redirected to next ranked hospital' }),
    }),
    'Redirected to next ranked Mumbai hospital; notified both hospitals & family tracker.',
  )

  const stopDispatch = () => runAction(
    () => api(`/api/command/emergencies/${current.emergencyId}/override`, {
      method: 'POST',
      token: session.token,
      body: JSON.stringify({ action: 'STOP_DISPATCH', reason: 'Command operator stopped dispatch for manual review.' }),
    }),
    'Dispatch stopped and bed hold released.',
  )

  const toggleHazard = (hazardId) => runAction(
    () => api(`/api/command/hazards/${hazardId}/toggle`, { method: 'POST', token: session.token, body: '{}' }),
    'Flood/closure hazard updated; active routes & ETAs refreshed.',
  )

  const resetDemo = () => runAction(
    () => api('/api/admin/reset', { method: 'POST', token: session.token, body: JSON.stringify({ includeExamples: true }) }),
    'Mumbai 108 demo reset with 3 example emergencies.',
  )

  const seedExamples = () => runAction(
    () => api('/api/admin/seed-examples', { method: 'POST', token: session.token, body: '{}' }),
    'Example Mumbai 108 emergencies loaded.',
  )

  const activeRoutes = s.assignments
    .filter((a) => !['COMPLETED', 'REJECTED', 'TIMED_OUT', 'OVERRIDDEN'].includes(a.decision) && a.route?.length > 1)
    .map((a) => ({
      id: a.assignmentId,
      points: a.route,
      color: a.unitCode?.startsWith('ALS') ? '#524AE9' : '#FC5000',
      dashed: true,
    }))

  const activeHazardsCount = (s.hazards || []).filter((h) => h.active).length
  const freeUnitsCount = s.ambulances.filter((u) => u.status === 'AVAILABLE').length

  return (
    <div className="cmd-wrap">
      <div className="cmd-toolbar">
        <div className="cmd-pills">
          <span className="cmd-stat-pill"><b>{activeEmergencies.length}</b> Active</span>
          <span className="cmd-stat-pill critical"><b>{activeEmergencies.filter((e) => e.priority?.level === 'P1').length}</b> Critical</span>
          <span className="cmd-stat-pill"><b>{freeUnitsCount}/{s.ambulances.length}</b> Units free</span>
          <button type="button" className={'cmd-tool-btn ' + (activeHazardsCount ? 'warn' : '')} onClick={() => setHazardOpen((v) => !v)}>
            <CloudRain size={14} /> Flood / Closures ({activeHazardsCount})
          </button>
        </div>

        <div className="cmd-actions">
          <span className="ai-badge"><Sparkles size={13} /> {health?.groqConfigured ? `AI ${health.groqModel}` : 'Rule Engine + AI Advisory'}</span>
          <button type="button" className="primary-button" onClick={() => setIntakeOpen((v) => !v)}>
            <Plus size={14} /> New 108 Call
          </button>
          <button type="button" className="dark-pill-btn" onClick={() => setSmsOpen(true)}>
            <MessageSquare size={14} /> Simulate incoming SMS
          </button>
          <button type="button" className="outline-button" onClick={seedExamples}>
            Example cases
          </button>
          <button type="button" className="outline-button" onClick={resetDemo}>
            <RotateCcw size={13} /> Reset demo
          </button>
        </div>
      </div>

      {hazardOpen && (
        <div className="hazard-bar">
          <b><CloudRain size={15} /> Mumbai Monsoon Flood &amp; Road Closure Layer (Flowchart: reroute &amp; refresh ETA)</b>
          <div className="hazard-chips">
            {(s.hazards || []).map((hz) => (
              <button
                key={hz.hazardId}
                type="button"
                className={'hazard-chip ' + (hz.active ? 'active' : '')}
                onClick={() => toggleHazard(hz.hazardId)}
              >
                {hz.active ? 'ACTIVE: ' : 'Clear: '}{hz.name} (+{hz.delayMinutes}m)
              </button>
            ))}
          </div>
        </div>
      )}

      {intakeOpen && (
        <form className="intake-108-bar" onSubmit={submit108Intake}>
          <div className="i108-title"><PhoneCall size={16} /> <b>108 Operator Call Intake</b> <small>Minimal triage: category, severity, Mumbai location</small></div>
          <div className="i108-fields">
            <select value={intakeForm.incidentType} onChange={(e) => setIntakeForm({ ...intakeForm, incidentType: e.target.value })}>
              <option value="ROAD_ACCIDENT">Road accident</option>
              <option value="CHEST_PAIN">Chest pain</option>
              <option value="BREATHING_DIFFICULTY">Breathing difficulty</option>
              <option value="BURN">Burn</option>
              <option value="PREGNANCY_EMERGENCY">Pregnancy emergency</option>
            </select>
            <input type="number" min="1" max="99" value={intakeForm.patientCount} onChange={(e) => setIntakeForm({ ...intakeForm, patientCount: Number(e.target.value) })} placeholder="Patients" />
            <select value={intakeForm.responsiveness} onChange={(e) => setIntakeForm({ ...intakeForm, responsiveness: e.target.value })}>
              <option value="Not responding">Not responding (P1)</option>
              <option value="Not sure">Not sure (P2)</option>
              <option value="Responsive">Responsive (P3)</option>
            </select>
            <input value={intakeForm.locationLabel} onChange={(e) => setIntakeForm({ ...intakeForm, locationLabel: e.target.value })} placeholder="Mumbai location label" />
            <button type="submit" className="primary-button" disabled={busy}>Create &amp; Rank</button>
          </div>
        </form>
      )}

      {current?.mciActive && (
        <div className="mci-alert-banner">
          <ShieldAlert size={18} />
          <span><b>MASS CASUALTY:</b> Mass-casualty mode ACTIVE for {current.emergencyId}. Tag patients (START) and distribute them across Mumbai hospitals.</span>
        </div>
      )}

      <div className="cmd-three-col">
        {/* Left: Incident queue */}
        <aside className="cmd-queue-col">
          <div className="col-head">
            <b>Incident queue</b>
            <span>{activeEmergencies.length} active</span>
          </div>
          {!s.emergencies.length && (
            <div className="queue-empty">
              <p>No active incidents yet.</p>
              <small>Send an SOS from Public SOS, click <b>New 108 Call</b>, or click <b>Simulate incoming SMS</b>.</small>
            </div>
          )}
          {s.emergencies.map((e) => (
            <button
              key={e.emergencyId}
              type="button"
              className={'queue-item ' + (current?.emergencyId === e.emergencyId ? 'selected' : '')}
              onClick={() => setSelectedId(e.emergencyId)}
            >
              <div className="qi-top">
                <span className={'prio-pill ' + String(e.priority?.level || 'P3').toLowerCase()}>{e.priority?.level}</span>
                <b>{e.incidentType.replaceAll('_', ' ')}</b>
                <span className="qi-count"><Users size={11} /> {e.patientCount}</span>
                {(e.mciSuggested || e.mciActive) && <span className="mci-mini">MCI</span>}
              </div>
              <div className="qi-mid">{e.priority?.redFlags?.[0] || e.responsiveness} · {e.channel}</div>
              <div className="qi-bot">
                <span>{e.emergencyId} · {e.status.replaceAll('_', ' ')}</span>
                {e.mergedReports?.length > 0 && <span className="merge-mini">{e.mergedReports.length + 1} merged</span>}
              </div>
            </button>
          ))}
        </aside>

        {/* Center: Map */}
        <section className="cmd-map-col">
          <MumbaiOperationsMap
            coords={current?.location || [19.038, 72.855]}
            incidents={activeEmergencies}
            ambulances={s.ambulances}
            hospitals={s.hospitals}
            hazards={s.hazards || []}
            routes={activeRoutes}
            selectedHospitalId={selectedHospitalId}
            className="cmd-main-map"
          />
        </section>

        {/* Right: Triage, Matching Engine & Dispatch */}
        <aside className="cmd-detail-col">
          {!current ? (
            <div className="cmd-overview-side">
              <div className="overview-kpis">
                <div><b>{freeUnitsCount}/{s.ambulances.length}</b><small>Units free</small></div>
                <div><b>{s.hospitals.reduce((a, h) => a + (h.units?.trauma?.available || 0), 0)}</b><small>Trauma beds</small></div>
                <div className="warn"><b>{s.hospitals.filter((h) => h.acceptance === 'DIVERTING').length}</b><small>ERs diverting</small></div>
              </div>
              <h4>Mumbai 108 Fleet</h4>
              <div className="mini-fleet-grid">
                {s.ambulances.map((u) => (
                  <div key={u.unitCode} className="mini-fleet-chip">
                    <span className={'lvl ' + u.serviceLevel.toLowerCase()}>{u.serviceLevel}</span>
                    <b>{u.unitCode}</b>
                    <small>{u.status}</small>
                  </div>
                ))}
              </div>
              <h4>Mumbai CSV/KML Hospitals · live capacity</h4>
              <div className="mini-hosp-list">
                {s.hospitals.slice(0, 8).map((h) => (
                  <div key={h.hospitalId} className="mini-hosp-row">
                    <div><b>{h.name}</b><small>{h.level} · Ward {h.ward}</small></div>
                    <div className="mini-beds">
                      <span>Emerg {h.units?.emergency?.available ?? 0}</span>
                      <span>Trauma {h.units?.trauma?.available ?? 0}</span>
                      <span className={'acc ' + h.acceptance.toLowerCase()}>{h.acceptance}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="case-panel-scroll">
              <div className="cp-head">
                <div>
                  <span className={'prio-pill ' + String(current.priority?.level || 'P3').toLowerCase()}>{current.priority?.level} {current.priority?.label}</span>
                  <span className="channel-tag">{current.channel || 'APP'}</span>
                  {current.mergedReports?.length > 0 && <span className="merge-tag">{current.mergedReports.length + 1} SOS merged</span>}
                </div>
                <small>{current.emergencyId}</small>
              </div>
              <h3>{current.incidentType.replaceAll('_', ' ')} · {current.patientCount} patient(s)</h3>
              <p className="cp-loc">{current.locationLabel} · {current.status.replaceAll('_', ' ')}</p>

              {(current.mciSuggested || current.patientCount >= 5) && !current.mciActive && (
                <div className="mci-suggest-box">
                  <b>MCI Coordinator suggests mass-casualty mode</b>
                  <small>{current.patientCount} patients reported in one incident.</small>
                  <div className="mci-btn-row">
                    <button type="button" className="danger-btn" disabled={busy} onClick={() => toggleMci(true)}>Activate MCI mode (shift lead)</button>
                    <button type="button" className="outline-button" disabled={busy} onClick={() => toggleMci(false)}>Not a mass casualty</button>
                  </div>
                </div>
              )}

              <div className="rule-lock-box">
                <div className="rlb-top">
                  <span>PRIORITY · SET BY {current.priority?.basis?.replaceAll('_', ' ')} {current.priority?.lockedCritical ? '· LOCKED' : ''}</span>
                  <b>{current.priority?.reason}</b>
                </div>
                <div className="prio-btn-row">
                  {['P1', 'P2', 'P3', 'P4'].map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      disabled={busy || (current.priority?.lockedCritical && lvl !== 'P1')}
                      className={'prio-select-btn ' + (current.priority?.level === lvl ? 'active ' + lvl.toLowerCase() : '')}
                      onClick={() => confirmPriority(lvl)}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
                <button type="button" className="secondary-button full-w" disabled={busy} onClick={askAdvisory}>
                  <Sparkles size={14} /> AI Triage Advisory (never lowers locked rules)
                </button>
                {advisory && (
                  <div className="advisory-note-box">
                    <b>{advisory.model}</b>
                    <p>{advisory.recommendation}</p>
                    <small>{advisory.explanation}</small>
                  </div>
                )}
              </div>

              {current.mciActive && (
                <div className="mci-tags-box">
                  <div className="mtb-head">
                    <b>MASS-CASUALTY MODE · START TAGS</b>
                    <button type="button" className="text-btn-sm" onClick={() => toggleMci(false)}>Stand down</button>
                  </div>
                  <div className="start-counters">
                    {['IMMEDIATE', 'DELAYED', 'MINOR', 'DECEASED', 'UNTAGGED'].map((cat) => (
                      <div key={cat} className={'sc-box ' + cat.toLowerCase()}>
                        <b>{(current.triageTags || []).filter((t) => t.category === cat).length}</b>
                        <small>{cat[0] + cat.slice(1).toLowerCase()}</small>
                      </div>
                    ))}
                  </div>
                  <div className="patient-tag-rows">
                    {(current.triageTags || []).map((pt) => (
                      <div key={pt.patientId} className="pt-row">
                        <span className="pt-id">{pt.patientId}</span>
                        {START_TAGS.map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            className={'pt-btn ' + cat.toLowerCase() + (pt.category === cat ? ' active' : '')}
                            onClick={() => tagPatient(pt.patientId, cat)}
                          >
                            {cat[0] + cat.slice(1).toLowerCase()}
                          </button>
                        ))}
                      </div>
                    ))}
                  </div>
                  {current.mciAllocations?.length > 0 && (
                    <div className="mci-dist-box">
                      <b>Patient distribution across Mumbai hospitals:</b>
                      {current.mciAllocations.slice(0, 6).map((a) => (
                        <small key={a.patientId}>Patient {a.patientId} ({a.category}) → {a.hospitalName} ({a.unit}{a.etaMinutes ? `, ${a.etaMinutes}m` : ''})</small>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Flowchart: Matching Engine Shortlist & Ranked Ambulances */}
              <div className="matching-box">
                <div className="mb-head">
                  <b>Matching Engine · Ranked Shortlist</b>
                  <small>Hard filters → Time-to-Treatment score</small>
                </div>
                {(activeCandidates?.shortlist || []).slice(0, 4).map((h, idx) => (
                  <label key={h.hospitalId} className={'shortlist-row ' + (selectedHospitalId === h.hospitalId ? 'selected' : '')}>
                    <input
                      type="radio"
                      name="dest-hosp"
                      checked={selectedHospitalId === h.hospitalId}
                      onChange={() => setSelectedHospitalId(h.hospitalId)}
                    />
                    <div>
                      <b>#{idx + 1} {h.name}</b>
                      <small>{h.reasons.join(' · ')}</small>
                      <small className="conf-line">Score {h.score} · Confidence: {h.dataConfidence} · Ward {h.ward}</small>
                    </div>
                  </label>
                ))}
                {activeCandidates?.excluded?.slice(0, 2).map((ex) => (
                  <small key={ex.hospitalId} className="excluded-note">{ex.reason}</small>
                ))}
              </div>

              <div className="dispatch-agent-box">
                <div className="mb-head">
                  <b>Dispatch Agent · Mumbai 108 Fleet</b>
                  <small>Select 1 or more units by road ETA</small>
                </div>
                {(activeCandidates?.fleet || []).slice(0, 5).map((u) => (
                  <label key={u.unitCode} className="fleet-check-row">
                    <input
                      type="checkbox"
                      checked={selectedUnits.includes(u.unitCode)}
                      onChange={(e) => {
                        if (e.target.checked) setSelectedUnits((prev) => [...prev, u.unitCode])
                        else setSelectedUnits((prev) => prev.filter((x) => x !== u.unitCode))
                      }}
                    />
                    <span className={'lvl ' + u.serviceLevel.toLowerCase()}>{u.serviceLevel}</span>
                    <b>{u.unitCode}</b>
                    <small>{u.hub}</small>
                    <strong>{u.etaMinutes}'</strong>
                  </label>
                ))}

                <div className="dispatch-cta-row">
                  <button
                    type="button"
                    className="danger-btn full-w"
                    disabled={busy || !selectedHospitalId || !selectedUnits.length}
                    onClick={dispatchSelected}
                  >
                    <Ambulance size={15} /> {current.currentAssignmentId ? `Re-dispatch (${selectedUnits.length} unit)` : `Dispatch ${selectedUnits.length} unit(s)`}
                  </button>
                  {current.hospitalId && (
                    <button type="button" className="outline-button" disabled={busy} onClick={triggerRedirect}>
                      <RefreshCw size={13} /> Redirect to next hospital
                    </button>
                  )}
                  {current.currentAssignmentId && (
                    <button type="button" className="outline-button" disabled={busy} onClick={stopDispatch}>
                      Stop &amp; review
                    </button>
                  )}
                </div>
              </div>

              {message && <div className="message-strip">{message}</div>}
            </div>
          )}
        </aside>
      </div>

      <div className="demo-footnote"><ShieldCheck size={14} /> Simulated Mumbai 108 Command Center · CSV/KML hospital coordinates with synthetic live beds.</div>

      <SmsSimulatorModal
        open={smsOpen}
        onClose={() => setSmsOpen(false)}
        apiBase={apiBase}
        onDelivered={(data) => {
          void refresh()
          if (data?.emergencyId) setSelectedId(data.emergencyId)
        }}
      />
    </div>
  )
}
