import { useEffect, useState } from 'react'
import { Check, Clock, FileText, Hospital, ShieldCheck, X } from 'lucide-react'

const UNIT_ROWS = [
  { key: 'emergency', label: 'Emergency' },
  { key: 'trauma', label: 'Trauma' },
  { key: 'icu', label: 'ICU' },
  { key: 'burns', label: 'Burns' },
  { key: 'cardiac', label: 'Cardiac (cath lab)' },
]

function CountdownBadge({ deadlineIso }) {
  const [secs, setSecs] = useState(() => Math.max(0, Math.round((new Date(deadlineIso).getTime() - Date.now()) / 1000)))
  useEffect(() => {
    const id = setInterval(() => {
      setSecs(Math.max(0, Math.round((new Date(deadlineIso).getTime() - Date.now()) / 1000)))
    }, 1000)
    return () => clearInterval(id)
  }, [deadlineIso])
  const m = Math.floor(secs / 60)
  const s = String(secs % 60).padStart(2, '0')
  return <span>No answer in {m}:{s} → escalates via SMS/IVR &amp; warms backup hospital</span>
}

export function HospitalPortal({ ctx }) {
  const { snapshot: s, session, api, refresh } = ctx
  const [selectedHospitalId, setSelectedHospitalId] = useState(session.user.hospitalId || s.hospitals[0]?.hospitalId || '')
  const [autoFollow, setAutoFollow] = useState(true)
  const [data, setData] = useState(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  const pendingAutoAlert = autoFollow ? s.preAlerts.find((a) => !a.handoverAt && ['SENT', 'ACCEPTED', 'AUTO_ACCEPTED'].includes(a.status)) : null
  const hospitalId = pendingAutoAlert?.hospitalId || selectedHospitalId
  const alertSyncKey = s.preAlerts.map((a) => a.preAlertId + a.status).join(',')
  const hospSyncKey = s.hospitals.map((h) => h.hospitalId + h.unitsUpdatedAt).join(',')

  const loadOverview = () => {
    if (!hospitalId) return
    api(`/api/hospital/overview?hospitalId=${encodeURIComponent(hospitalId)}`, { token: session.token })
      .then(setData)
      .catch((err) => setMsg(err.message))
  }

  useEffect(() => {
    if (!hospitalId) return undefined
    let cancelled = false
    api(`/api/hospital/overview?hospitalId=${encodeURIComponent(hospitalId)}`, { token: session.token })
      .then((res) => { if (!cancelled) setData(res) })
      .catch((err) => { if (!cancelled) setMsg(err.message) })
    return () => { cancelled = true }
  }, [hospitalId, alertSyncKey, hospSyncKey, api, session.token])

  const hospital = data?.hospital || s.hospitals.find((h) => h.hospitalId === hospitalId)
  const preAlerts = data?.preAlerts || []
  const waitingAlerts = preAlerts.filter((a) => a.status === 'SENT')
  const incomingAlerts = preAlerts.filter((a) => ['ACCEPTED', 'AUTO_ACCEPTED'].includes(a.status) && !a.handoverAt)

  const respondAlert = async (preAlertId, decision) => {
    setBusy(true)
    setMsg('')
    try {
      await api(`/api/hospital/prealerts/${preAlertId}/respond`, {
        method: 'POST',
        token: session.token,
        body: JSON.stringify({ decision }),
      })
      setMsg(decision === 'ACCEPT' ? 'Soft-hold confirmed on bed & ER team.' : 'Pre-alert declined; redirected to next ranked Mumbai hospital.')
      await refresh()
      loadOverview()
    } catch (err) {
      setMsg(err.message)
    } finally {
      setBusy(false)
    }
  }

  const updateUnit = async (unitKey, nextAvailable, nextStatus) => {
    if (!hospital) return
    setBusy(true)
    setMsg('')
    try {
      await api(`/api/hospital/beds/${hospital.hospitalId}`, {
        method: 'PATCH',
        token: session.token,
        body: JSON.stringify({
          unit: unitKey,
          available: Math.max(0, nextAvailable),
          status: nextStatus,
        }),
      })
      await refresh()
      loadOverview()
      if (nextStatus === 'DIVERTING') {
        setMsg(`${unitKey.toUpperCase()} set to DIVERTING — approaching cases automatically redirected to next ranked hospital.`)
      }
    } catch (err) {
      setMsg(err.message)
    } finally {
      setBusy(false)
    }
  }

  const confirmArrival = async (preAlertId) => {
    setBusy(true)
    try {
      await api(`/api/hospital/prealerts/${preAlertId}/arrival`, { method: 'POST', token: session.token, body: '{}' })
      setMsg('Arrival confirmed; soft-hold converted to occupied bed.')
      await refresh()
      loadOverview()
    } catch (err) {
      setMsg(err.message)
    } finally {
      setBusy(false)
    }
  }

  const freeBedsTotal = UNIT_ROWS.reduce((sum, u) => sum + Number(hospital?.units?.[u.key]?.available || 0), 0)
  const divertingUnitsCount = UNIT_ROWS.filter((u) => hospital?.units?.[u.key]?.status === 'DIVERTING').length
  const srcRef = hospital?.sourceReference
    ? `${hospital.sourceReference.file} #${hospital.sourceReference.recordId}` + (hospital.sourceReference.linkedKmlReference ? ` + ${hospital.sourceReference.linkedKmlReference.file} #${hospital.sourceReference.linkedKmlReference.objectId}` : '')
    : 'CSV/KML reference'

  return (
    <div className="hosp-wrap">
      <div className="hospital-banner">
        <div className="hospital-avatar"><Hospital size={22} /></div>
        <div>
          <div className="section-kicker">MUMBAI HOSPITAL ER · WARD {hospital?.ward || '—'} · {hospital?.level || 'Hospital'} · {hospital?.verification || 'UNVERIFIED'}</div>
          <h2>{hospital?.name || 'Select Mumbai hospital'}</h2>
          <span>{hospital?.address} · Source: {srcRef} · Listed beds (reference only): {hospital?.listedTotalBeds ?? '—'}</span>
        </div>
        <select
          className="facility-select"
          aria-label="Choose Mumbai hospital"
          value={hospitalId}
          onChange={(e) => { setAutoFollow(false); setSelectedHospitalId(e.target.value) }}
        >
          {s.hospitals.map((h) => (
            <option key={h.hospitalId} value={h.hospitalId}>{h.name} (Ward {h.ward})</option>
          ))}
        </select>
      </div>

      <div className="hosp-kpi-4">
        <div className={'hk-card ' + (waitingAlerts.length ? 'alert' : '')}><b>{waitingAlerts.length}</b><small>Waiting for answer</small></div>
        <div className="hk-card"><b>{incomingAlerts.length}</b><small>Incoming</small></div>
        <div className="hk-card"><b>{freeBedsTotal}</b><small>Free beds (synthetic)</small></div>
        <div className="hk-card"><b>{divertingUnitsCount}</b><small>Units diverting</small></div>
      </div>

      <div className="hosp-two-col">
        <section className="hosp-alerts-col">
          {waitingAlerts.map((alert) => (
            <div key={alert.preAlertId} className="atmist-card">
              <div className="atmist-head">
                <div>
                  <span className="atmist-tag">PRE-ALERT</span>
                  <b>{alert.priority} Critical</b> · {alert.emergencyId}
                </div>
                <div className="atmist-eta">
                  {alert.unitCode} · ETA {alert.etaRange ? `${alert.etaRange[0]}–${alert.etaRange[1]}` : alert.etaMinutes} min
                  {alert.atmist?.etaDeltaMinutes ? ` (${alert.atmist.etaDeltaMinutes > 0 ? '+' : ''}${alert.atmist.etaDeltaMinutes}m delta)` : ''}
                </div>
              </div>

              <div className="atmist-table">
                <div><span>A</span><b>Age/sex</b><p>{alert.atmist?.ageSex || 'Age not recorded, sex not recorded'}</p></div>
                <div><span>T</span><b>Time of incident</b><p>{alert.atmist?.timeOfIncident || '—'}</p></div>
                <div><span>M</span><b>Mechanism</b><p>{alert.atmist?.mechanism || 'Emergency'}</p></div>
                <div><span>I</span><b>Injuries</b><p>{alert.atmist?.injuries || `${alert.patientCount} patient(s)`}</p></div>
                <div><span>S</span><b>Signs</b><p>{alert.atmist?.signs || 'Assessed'}</p></div>
                <div><span>T</span><b>Treatment</b><p>{alert.atmist?.treatment || 'None recorded yet'}</p></div>
              </div>

              {alert.atmist?.floodWarning && (
                <div className="atmist-flood-note">Route flood advisory: {alert.atmist.floodWarning}</div>
              )}

              <div className="atmist-actions">
                <button type="button" className="atmist-accept-btn" disabled={busy} onClick={() => respondAlert(alert.preAlertId, 'ACCEPT')}>
                  <Check size={17} /> ACCEPT (Soft-hold {alert.bedAssignment?.unit} bed)
                </button>
                <button type="button" className="atmist-decline-btn" disabled={busy} onClick={() => respondAlert(alert.preAlertId, 'DECLINE')}>
                  <X size={15} /> Decline
                </button>
              </div>
              <div className="atmist-timer">
                <Clock size={12} /> <CountdownBadge deadlineIso={alert.acknowledgementDeadlineAt} />
              </div>
            </div>
          ))}

          <div className="panel incoming-panel">
            <div className="panel-title">
              <span className="panel-icon"><FileText size={16} /></span>
              <div><h2>Incoming patients</h2><small>Confirmed soft-hold &amp; en-route arrivals</small></div>
            </div>
            {!incomingAlerts.length ? (
              <div className="empty-state"><span>No incoming patients awaiting arrival.</span></div>
            ) : incomingAlerts.map((alert) => (
              <div key={alert.preAlertId} className="incoming-row">
                <div>
                  <span className={'prio-pill ' + String(alert.priority || 'P1').toLowerCase()}>{alert.priority}</span>
                  <b>{alert.atmist?.ageSex || 'Patient'} · {alert.atmist?.mechanism}</b>
                  <small>{alert.atmist?.signs} · Bed hold: {alert.bedAssignment?.bedLabel} ({alert.bedAssignment?.reservationStatus})</small>
                </div>
                <div className="ir-right">
                  <b>{alert.unitCode}</b>
                  <small>ETA {alert.etaMinutes} min</small>
                  {!alert.arrivalConfirmedAt ? (
                    <button type="button" className="secondary-button" disabled={busy} onClick={() => confirmArrival(alert.preAlertId)}>
                      Confirm arrival
                    </button>
                  ) : (
                    <span className="hold-badge">Arrived</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        <aside className="panel hosp-cap-col">
          <div className="panel-title">
            <span className="panel-icon"><Hospital size={16} /></span>
            <div><h2>Live capacity</h2><small>Synthetic demo beds · updates trigger approach rerouting if Diverting</small></div>
          </div>

          {UNIT_ROWS.map(({ key, label }) => {
            const unit = hospital?.units?.[key] || { available: 0, capacity: 0, status: 'DIVERTING' }
            const status = unit.status || 'ACCEPTING'
            return (
              <div key={key} className="cap-unit-card">
                <div className="cuc-top">
                  <b>{label}</b>
                  <div className="bed-stepper">
                    <button type="button" disabled={busy || unit.available <= 0} onClick={() => updateUnit(key, unit.available - 1, status)}>−</button>
                    <span>{unit.available}</span>
                    <button type="button" disabled={busy} onClick={() => updateUnit(key, unit.available + 1, status)}>+</button>
                  </div>
                </div>
                <div className="cuc-status-row">
                  {['ACCEPTING', 'LIMITED', 'DIVERTING'].map((st) => (
                    <button
                      key={st}
                      type="button"
                      disabled={busy}
                      className={'cap-status-btn ' + st.toLowerCase() + (status === st ? ' active' : '')}
                      onClick={() => updateUnit(key, unit.available, st)}
                    >
                      {st[0] + st.slice(1).toLowerCase()}
                    </button>
                  ))}
                </div>
                <small className="cuc-time">
                  Updated {hospital?.unitsUpdatedAt ? new Date(hospital.unitsUpdatedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '—'} · Reserved: {unit.reserved || 0}
                </small>
              </div>
            )
          })}
        </aside>
      </div>

      {msg && <div className="message-strip">{msg}</div>}
      <div className="demo-footnote"><ShieldCheck size={14} /> Mumbai 108 Hospital ER Portal · Static listed beds from CSV/KML are reference only; live counts are synthetic.</div>
    </div>
  )
}
