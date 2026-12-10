import { useEffect, useState } from 'react'
import { Ambulance, Check, LocateFixed, Navigation, RefreshCw, Send, ShieldCheck } from 'lucide-react'
import { MumbaiOperationsMap } from '../components/MapWidgets'

export function CrewPortal({ ctx }) {
  const { snapshot: s, session, api, refresh } = ctx
  const [unitCode, setUnitCode] = useState(session.user.unitCode || 'ALS-1')
  const [data, setData] = useState(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [gpsActive, setGpsActive] = useState(false)
  const [gpsWatch, setGpsWatch] = useState(null)
  const [treatmentNote, setTreatmentNote] = useState('')
  const [etaDelta, setEtaDelta] = useState(0)

  const emergencyStamp = s.emergencies.map((e) => e.updatedAt).join(',')
  const fleetStamp = s.ambulances.map((a) => a.status + a.locationUpdatedAt).join(',')

  const loadAssignment = () => {
    api(`/api/crew/assignment?unitCode=${encodeURIComponent(unitCode)}`, { token: session.token })
      .then(setData)
      .catch((err) => setMsg(err.message))
  }

  useEffect(() => {
    let cancelled = false
    api(`/api/crew/assignment?unitCode=${encodeURIComponent(unitCode)}`, { token: session.token })
      .then((res) => { if (!cancelled) setData(res) })
      .catch((err) => { if (!cancelled) setMsg(err.message) })
    return () => { cancelled = true }
  }, [unitCode, emergencyStamp, fleetStamp, api, session.token])

  useEffect(() => () => {
    if (gpsWatch != null && navigator.geolocation) navigator.geolocation.clearWatch(gpsWatch)
  }, [gpsWatch])

  const enableGps = () => {
    if (!navigator.geolocation) {
      setMsg('Browser GPS is unavailable.')
      return
    }
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        api('/api/crew/location', {
          method: 'PATCH',
          token: session.token,
          body: JSON.stringify({
            unitCode,
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
          }),
        })
          .then(() => { setGpsActive(true); setMsg('Device GPS updated on Mumbai operations map.') })
          .catch((e) => setMsg(e.message))
      },
      (err) => setMsg(err.message),
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 12000 },
    )
    setGpsWatch(id)
  }

  const sendAction = async (path, body, okText) => {
    setBusy(true)
    setMsg('')
    try {
      await api(path, { method: 'POST', token: session.token, body: JSON.stringify(body) })
      setMsg(okText)
      await refresh()
      loadAssignment()
    } catch (err) {
      setMsg(err.message)
    } finally {
      setBusy(false)
    }
  }

  const sendPrealertUpdate = (e) => {
    e.preventDefault()
    if (!emergency) return
    void sendAction(
      `/api/crew/emergencies/${emergency.emergencyId}/prealert-update`,
      { treatmentNote, etaDeltaMinutes: Number(etaDelta) || 0 },
      'Updated ATMIST condition & ETA delta sent to receiving Hospital ER.',
    )
    setTreatmentNote('')
    setEtaDelta(0)
  }

  const ambulance = data?.ambulance || s.ambulances.find((a) => a.unitCode === unitCode)
  const assignment = data?.assignment
  const emergency = data?.emergency
  const hospital = data?.hospital
  const preAlert = data?.preAlert

  const nextStepMap = {
    EN_ROUTE: { status: 'AT_SCENE', label: 'ON SCENE' },
    AT_SCENE: { status: 'PICKED_UP', label: 'PICKED UP' },
    PICKED_UP: { status: 'AT_HOSPITAL', label: 'AT HOSPITAL' },
    AT_HOSPITAL: { status: 'HANDOVER_CONFIRMED', label: 'CONFIRM HANDOVER' },
  }
  const nextStep = emergency ? nextStepMap[emergency.status] : null

  return (
    <div className="crew-mobile-wrap">
      <div className="crew-top-bar">
        <div className="ctb-left">
          <span className={'lvl ' + String(ambulance?.serviceLevel || 'ALS').toLowerCase()}>{ambulance?.serviceLevel || 'ALS'}</span>
          <select aria-label="Select Mumbai 108 unit" value={unitCode} onChange={(e) => setUnitCode(e.target.value)}>
            {s.ambulances.map((a) => (
              <option key={a.unitCode} value={a.unitCode}>{a.unitCode} ({a.serviceLevel}) · {a.status}</option>
            ))}
          </select>
        </div>
        <div className="ctb-right">
          <span className="online-pill"><i /> {gpsActive ? 'Device GPS' : 'Online'}</span>
          <button type="button" className="outline-button" onClick={enableGps}><LocateFixed size={13} /> GPS</button>
        </div>
      </div>

      {assignment && emergency ? (
        <div className="crew-phone-card">
          <div className="cpc-head">
            <span className={'prio-pill ' + String(emergency.priority?.level || 'P1').toLowerCase()}>
              {emergency.priority?.level} {emergency.priority?.label}
            </span>
            <span className="cpc-ref">{emergency.emergencyId}</span>
          </div>

          <h2>{emergency.incidentType.replaceAll('_', ' ')} · {emergency.patientCount} patient(s)</h2>
          <p className="cpc-sub">
            {emergency.priority?.redFlags?.[0] || emergency.responsiveness} · {emergency.locationLabel}
          </p>

          <div className="cpc-dest-strip">
            <div>
              <small>RECEIVING HOSPITAL</small>
              <b>{hospital?.name || 'Matching hospital…'}</b>
            </div>
            <div>
              <small>ETA RANGE</small>
              <strong>{assignment.etaRange ? `${assignment.etaRange[0]}–${assignment.etaRange[1]}m` : `${assignment.etaMinutes}m`}</strong>
            </div>
            <div>
              <small>ER HOLD</small>
              <span className="hold-badge">{preAlert?.status || 'SENT'}</span>
            </div>
          </div>

          {assignment.hazards?.length > 0 && (
            <div className="hazard-alert-inline">
              Flood/closure detour active: {assignment.hazards.map((h) => h.name).join(', ')}
            </div>
          )}

          <div className="crew-map-frame">
            <MumbaiOperationsMap
              coords={ambulance?.location || emergency.location}
              incidents={[emergency]}
              ambulances={ambulance ? [ambulance] : []}
              hospitals={hospital ? [hospital] : []}
              hazards={s.hazards || []}
              routes={assignment.route?.length > 1 ? [{ id: 'crew-route', points: assignment.route, color: '#524AE9' }] : []}
              className="crew-map-canvas"
            />
          </div>

          {assignment.decision === 'OFFERED' ? (
            <div className="crew-big-actions">
              <button
                type="button"
                className="crew-big-red-btn"
                disabled={busy}
                onClick={() => sendAction(`/api/crew/assignments/${assignment.assignmentId}/respond`, { decision: 'ACCEPT' }, 'Job accepted — en route to scene.')}
              >
                ACCEPT JOB
              </button>
              <button
                type="button"
                className="outline-button"
                disabled={busy}
                onClick={() => sendAction(`/api/crew/assignments/${assignment.assignmentId}/respond`, { decision: 'REJECT' }, 'Declined; backup 108 unit notified.')}
              >
                Decline · reassign backup
              </button>
            </div>
          ) : (
            <div className="crew-big-actions">
              {nextStep && (
                <button
                  type="button"
                  className="crew-big-blue-btn"
                  disabled={busy}
                  onClick={() => sendAction(`/api/crew/emergencies/${emergency.emergencyId}/status`, { status: nextStep.status, unitCode }, `Status updated: ${nextStep.label}`)}
                >
                  <Check size={18} /> {nextStep.label}
                </button>
              )}
              {hospital && (
                <button
                  type="button"
                  className="outline-button"
                  disabled={busy}
                  onClick={() => sendAction(`/api/command/emergencies/${emergency.emergencyId}/redirect`, { reason: 'Crew requested alternate hospital on approach' }, 'Redirected to next ranked hospital.')}
                >
                  <RefreshCw size={13} /> Request hospital redirect
                </button>
              )}
            </div>
          )}

          <form className="crew-prealert-form" onSubmit={sendPrealertUpdate}>
            <b><Navigation size={14} /> Send live ATMIST condition / ETA delta to Hospital ER</b>
            <div className="cpf-row">
              <input
                type="text"
                maxLength={140}
                placeholder="Condition / treatment note (e.g. IV started, O2 6L)"
                value={treatmentNote}
                onChange={(e) => setTreatmentNote(e.target.value)}
              />
              <input
                type="number"
                min="-15"
                max="30"
                value={etaDelta}
                onChange={(e) => setEtaDelta(e.target.value)}
                title="ETA delta (min)"
                className="eta-delta-input"
              />
              <button type="submit" className="secondary-button" disabled={busy}>
                <Send size={13} /> Update ER
              </button>
            </div>
          </form>
        </div>
      ) : (
        <div className="empty-workspace">
          <div className="empty-icon"><Ambulance size={24} /></div>
          <h2>{unitCode} · {ambulance?.status || 'AVAILABLE'}</h2>
          <p>Standing by at <b>{ambulance?.hub || 'Mumbai 108 Hub'}</b>. New dispatches appear here automatically.</p>
        </div>
      )}

      {msg && <div className="message-strip">{msg}</div>}
      <div className="demo-footnote"><ShieldCheck size={14} /> Mumbai 108 Crew Mobile View · Simulated dispatch &amp; opt-in device GPS.</div>
    </div>
  )
}
