import { useEffect, useState } from 'react'
import { Activity, AlertTriangle, Building2, Check, FileText, RefreshCw, RotateCcw, ShieldCheck, Sparkles } from 'lucide-react'

function formatStageValue(val, unit) {
  if (val == null) return '—'
  if (unit === 'sec') return `${Math.round(val)} s`
  const mins = Math.floor(val)
  const secs = Math.round((val - mins) * 60)
  return secs > 0 && mins < 10 ? `${mins}m ${String(secs).padStart(2, '0')}s` : `${Math.round(val)} min`
}

export function AdminPortal({ ctx }) {
  const { snapshot: s, session, api, refresh } = ctx
  const [windowParam, setWindowParam] = useState('7d')
  const [auditCat, setAuditCat] = useState('ALL')
  const [overview, setOverview] = useState(null)
  const [error, setError] = useState('')

  const loadOverview = () => {
    api(`/api/admin/overview?window=${windowParam}&auditCategory=${auditCat}`, { token: session.token })
      .then(setOverview)
      .catch((err) => setError(err.message))
  }

  useEffect(() => {
    let cancelled = false
    api(`/api/admin/overview?window=${windowParam}&auditCategory=${auditCat}`, { token: session.token })
      .then((res) => { if (!cancelled) setOverview(res) })
      .catch((err) => { if (!cancelled) setError(err.message) })
    return () => { cancelled = true }
  }, [windowParam, auditCat, s.emergencies.length, s.auditLogs.length, api, session.token])

  const resetDemo = async () => {
    await api('/api/admin/reset', { method: 'POST', token: session.token, body: JSON.stringify({ includeExamples: true }) })
    await refresh()
    loadOverview()
  }

  const k = overview?.kpis || {}
  const fs = overview?.facilitySummary || s.facilitySummary
  const pmix = overview?.priorityMix || { P1: 0, P2: 0, P3: 0, P4: 0 }
  const totalPrio = Math.max(1, pmix.P1 + pmix.P2 + pmix.P3 + pmix.P4)
  const smix = overview?.sosArrivalMix || { APP: 0, VOICE_108: 0, SMS: 0, OFFLINE_QUEUE: 0 }
  const totalArrival = Math.max(1, smix.APP + smix.VOICE_108 + smix.SMS + smix.OFFLINE_QUEUE)
  const maxHour = Math.max(1, ...(overview?.callsPerHour || []).map((c) => c.count))

  return (
    <div className="adm-wrap">
      <div className="adm-top-bar">
        <div className="adm-hist-note">
          Includes <b>{overview?.seededHistoryCount ?? 70} simulated past Mumbai 108 incidents</b> (clearly fictional) plus <b>{overview?.liveSessionCount ?? s.emergencies.length} live demo incidents</b> from this session.
        </div>
        <div className="adm-window-controls">
          {[['24h', '24 h'], ['7d', '7 days'], ['30d', '30 days']].map(([val, lbl]) => (
            <button key={val} type="button" className={'win-btn ' + (windowParam === val ? 'active' : '')} onClick={() => setWindowParam(val)}>
              {lbl}
            </button>
          ))}
          <button type="button" className="outline-button" onClick={loadOverview}><RefreshCw size={13} /> Refresh</button>
          <button type="button" className="outline-button" onClick={resetDemo}><RotateCcw size={13} /> Reset</button>
        </div>
      </div>

      {/* 5 KPI Cards matching Video 02:58 */}
      <div className="adm-kpi-5">
        <div className="ak-card">
          <span>Call → dispatch, P1</span>
          <b>{k.callToDispatchP1Sec != null ? `${Math.round(k.callToDispatchP1Sec)} s` : '—'} {k.callToDispatchP1Sec > 60 && <AlertTriangle size={16} className="warn-ico" />}</b>
          <small>p90 {k.callToDispatchP1P90Sec != null ? `${Math.round(k.callToDispatchP1P90Sec)}s` : '—'} · target 60 s</small>
        </div>
        <div className="ak-card">
          <span>Dispatch → scene</span>
          <b>{formatStageValue(k.dispatchToSceneMin, 'min')}</b>
          <small>p90 {formatStageValue(k.dispatchToSceneP90Min, 'min')} · Mumbai fleet</small>
        </div>
        <div className="ak-card">
          <span>Right hospital first time</span>
          <b>{k.rightHospitalFirstTimePct ?? 100}%</b>
          <small>{k.rightHospitalCount ?? 0} of {k.totalTransports ?? 0} transports</small>
        </div>
        <div className="ak-card">
          <span>Handover delay at ER</span>
          <b>{formatStageValue(k.handoverDelayMin, 'min')}</b>
          <small>p90 {formatStageValue(k.handoverDelayP90Min, 'min')}</small>
        </div>
        <div className="ak-card">
          <span>SMS / offline share</span>
          <b>{k.smsOfflineSharePct ?? 0}%</b>
          <small>SOS other apps would miss</small>
        </div>
      </div>

      <div className="adm-grid-2">
        <section className="panel">
          <div className="panel-title">
            <span className="panel-icon"><Activity size={16} /></span>
            <div><h2>Response times</h2><small>Median and 90th percentile · simulated + live events</small></div>
          </div>
          <div className="rt-table">
            <div className="rt-head"><span>STAGE</span><span>MEDIAN</span><span>P90</span><span>CASES</span></div>
            {(overview?.stages || []).map((st) => (
              <div key={st.label} className="rt-row">
                <div><b>{st.label}</b><small>{st.sub}</small></div>
                <b>{formatStageValue(st.median, st.unit)}</b>
                <span>{formatStageValue(st.p90, st.unit)}</span>
                <span>{st.sampleSize}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="panel">
          <div className="panel-title">
            <span className="panel-icon"><Activity size={16} /></span>
            <div><h2>Calls per hour</h2><small>Last 24 hours · simulated + session</small></div>
          </div>
          <div className="cph-bars">
            {(overview?.callsPerHour || []).map((b, idx) => (
              <div key={idx} className="cph-bar-col" title={`${b.count} calls`}>
                <i style={{ height: `${Math.max(4, Math.round((b.count / maxHour) * 100))}%` }} />
              </div>
            ))}
          </div>
          <div className="cph-axis"><span>24h ago</span><span>12h ago</span><span>now</span></div>

          <h4 className="sub-h4">Priority mix</h4>
          <div className="prio-stacked">
            <span className="p1" style={{ width: `${(pmix.P1 / totalPrio) * 100}%` }} />
            <span className="p2" style={{ width: `${(pmix.P2 / totalPrio) * 100}%` }} />
            <span className="p3" style={{ width: `${(pmix.P3 / totalPrio) * 100}%` }} />
            <span className="p4" style={{ width: `${(pmix.P4 / totalPrio) * 100}%` }} />
          </div>
          <div className="prio-legend">
            <span><i className="dot p1" />P1 Critical {pmix.P1}</span>
            <span><i className="dot p2" />P2 Serious {pmix.P2}</span>
            <span><i className="dot p3" />P3 Urgent {pmix.P3}</span>
            <span><i className="dot p4" />P4 Minor {pmix.P4}</span>
          </div>

          <h4 className="sub-h4">How SOS arrived</h4>
          <div className="arrival-mix">
            {[
              ['App (internet)', smix.APP],
              ['Voice (108 line)', smix.VOICE_108],
              ['SMS (signal only)', smix.SMS],
              ['Queued offline', smix.OFFLINE_QUEUE],
            ].map(([lbl, cnt]) => (
              <div key={lbl} className="am-row">
                <span>{lbl}</span>
                <div className="am-bar"><i style={{ width: `${Math.round((cnt / totalArrival) * 100)}%` }} /></div>
                <b>{cnt} · {Math.round((cnt / totalArrival) * 100)}%</b>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="adm-grid-2">
        <section className="panel">
          <div className="panel-title">
            <span className="panel-icon"><AlertTriangle size={16} /></span>
            <div><h2>Mumbai blind spots</h2><small>Dispatch → scene where ambulances are slowest vs 10 min target</small></div>
          </div>
          {(overview?.blindSpots || []).map((bs) => (
            <div key={bs.zone} className="bs-row">
              <div>
                <b>{bs.medianToSceneMin > 10 && <AlertTriangle size={12} className="warn-ico" />} {bs.zone}</b>
              </div>
              <div className="bs-bar"><i className={bs.medianToSceneMin > 10 ? 'warn' : ''} style={{ width: `${Math.min(100, (bs.medianToSceneMin / 22) * 100)}%` }} /></div>
              <b>{bs.medianToSceneMin} min</b>
              <span>{bs.p90Min}m</span>
              <span>{bs.cases}</span>
            </div>
          ))}
          <div className="bs-note">Mumbai zones &gt;10 min median suggest placing a standby 108 ambulance during peak &amp; monsoon hours.</div>
        </section>

        <section className="panel">
          <div className="panel-title">
            <span className="panel-icon"><Building2 size={16} /></span>
            <div><h2>Fleet &amp; hospitals now</h2><small>{s.ambulances.length} Mumbai units · {s.hospitals.length} emergency-eligible CSV/KML hospitals</small></div>
          </div>
          <div className="fh-pills">
            <span className="fh-pill">{s.ambulances.filter((a) => !['AVAILABLE', 'ON_STANDBY'].includes(a.status)).length} Active</span>
            <span className="fh-pill ok">{s.ambulances.filter((a) => a.status === 'AVAILABLE').length} Available</span>
            <span className="fh-pill">{s.hospitals.filter((h) => h.acceptance === 'DIVERTING').length} Diverting</span>
          </div>
          <div className="fh-list">
            {s.hospitals.slice(0, 7).map((h) => (
              <div key={h.hospitalId} className="fh-row">
                <div><b>{h.name}</b><small>Ward {h.ward} · {h.level}</small></div>
                <div className="fh-units">
                  <span>Emerg {h.units?.emergency?.available ?? 0}</span>
                  <span>Trauma {h.units?.trauma?.available ?? 0}</span>
                  <span>ICU {h.units?.icu?.available ?? 0}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* AI Oversight & Audit Log matching Video 03:05 */}
      <div className="adm-grid-2">
        <section className="panel">
          <div className="panel-title">
            <span className="panel-icon"><Sparkles size={16} /></span>
            <div><h2>AI oversight</h2><small>Live incidents + seeded oversight. AI suggests; red-flag rules &amp; dispatchers decide.</small></div>
          </div>
          <div className="ai-over-4">
            <div><b>{overview?.aiOversight?.suggestions ?? 0}</b><small>Suggestions</small></div>
            <div><b>{overview?.aiOversight?.agreedWithRules ?? 0}</b><small>Agreed with rules</small></div>
            <div><b>{overview?.aiOversight?.raisedPriority ?? 0}</b><small>Raised priority</small></div>
            <div><b>{overview?.aiOversight?.changedByDispatcher ?? 0}</b><small>Changed by dispatcher</small></div>
          </div>
          <div className="ai-guardrails">
            <span><Check size={13} /> AI can raise a priority, never lower one or touch a red-flag P1</span>
            <span><Check size={13} /> If AI is slow, wrong or down, SOS goes through on rules instantly</span>
            <span><Check size={13} /> Personal contact fields are stripped before any AI call</span>
          </div>
        </section>

        <section className="panel">
          <div className="audit-head-row">
            <div className="panel-title">
              <span className="panel-icon"><FileText size={16} /></span>
              <div><h2>Audit log</h2><small>Read-only · every priority, pre-emption, override, redirect &amp; escalation</small></div>
            </div>
            <div className="audit-tabs">
              {[['ALL', 'All'], ['PEOPLE', 'People'], ['AGENTS', 'Agents'], ['ESCALATIONS', 'Escalations']].map(([cat, lbl]) => (
                <button key={cat} type="button" className={'win-btn ' + (auditCat === cat ? 'active' : '')} onClick={() => setAuditCat(cat)}>{lbl}</button>
              ))}
            </div>
          </div>
          <div className="audit-scroll">
            {(overview?.audits || s.auditLogs).slice(0, 15).map((a) => (
              <div className="audit-row" key={a.auditId}>
                <time>{new Date(a.occurredAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</time>
                <span className="audit-actor">{a.actorId || a.actorRole}</span>
                <b>{a.action.replaceAll('_', ' ')}</b>
                <small>{a.targetId}{a.reason ? ` · ${a.reason}` : ''}</small>
              </div>
            ))}
            {!(overview?.audits || s.auditLogs).length && <div className="empty-state"><span>No audit events yet in this category.</span></div>}
          </div>
        </section>
      </div>

      <CaseFollowUp token={session.token} cases={overview?.followUps || []} onSaved={loadOverview} api={api} />
      <FacilityRegistry token={session.token} summary={fs} api={api} />

      {error && <div className="message-strip">{error}</div>}
      <div className="demo-footnote"><ShieldCheck size={14} /> Simulated Mumbai 108 Admin Console · CSV/KML registry + synthetic history.</div>
    </div>
  )
}

function CaseFollowUp({ token, cases, onSaved, api }) {
  const [outcomes, setOutcomes] = useState({})
  const [notes, setNotes] = useState({})
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  const closeCase = async (id) => {
    setBusy(true)
    setMessage('')
    try {
      await api(`/api/command/emergencies/${id}/close`, {
        method: 'POST',
        token,
        body: JSON.stringify({ outcome: outcomes[id] || 'UNKNOWN', note: notes[id] || '' }),
      })
      setMessage('Case closed and outcome added to audit history.')
      await onSaved()
    } catch (err) {
      setMessage(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="panel case-followup-panel">
      <div className="panel-title">
        <span className="panel-icon"><Check size={16} /></span>
        <div><h2>Close case &amp; record outcome</h2><small>Completed handovers awaiting operational feedback</small></div>
      </div>
      {cases.length ? cases.map((item) => (
        <div className="followup-row" key={item.emergencyId}>
          <div className="followup-case"><b>{item.emergencyId}</b><small>{item.incidentType?.replaceAll('_', ' ')} · {item.patientCount} patient(s)</small></div>
          <select value={outcomes[item.emergencyId] || 'UNKNOWN'} onChange={(e) => setOutcomes({ ...outcomes, [item.emergencyId]: e.target.value })}>
            <option value="UNKNOWN">Outcome unknown</option>
            <option value="TREATED_STABILIZED">Treated / stabilized</option>
            <option value="TRANSFERRED">Transferred</option>
            <option value="NOT_ADMITTED">Not admitted</option>
          </select>
          <input maxLength={240} placeholder="Optional operational note" value={notes[item.emergencyId] || ''} onChange={(e) => setNotes({ ...notes, [item.emergencyId]: e.target.value })} />
          <button type="button" className="primary-button" disabled={busy} onClick={() => closeCase(item.emergencyId)}>Close case</button>
        </div>
      )) : <div className="empty-state"><span>No completed cases need follow-up.</span></div>}
      {message && <div className="message-strip">{message}</div>}
    </section>
  )
}

function FacilityRegistry({ token, summary, api }) {
  const [category, setCategory] = useState('ALL')
  const [query, setQuery] = useState('')
  const [rows, setRows] = useState([])
  const [total, setTotal] = useState(0)

  useEffect(() => {
    const params = new URLSearchParams()
    if (category === 'MISSING_COORDINATES') params.set('unresolved', 'true')
    else if (category !== 'ALL') params.set('category', category)
    if (query.trim()) params.set('q', query.trim())
    api('/api/admin/facilities?' + params.toString(), { token })
      .then((r) => { setRows(r.facilities || []); setTotal(r.totalMatching || 0) })
      .catch(() => {})
  }, [token, category, query, api])

  return (
    <section className="panel facility-registry-panel">
      <div className="facility-registry-head">
        <div className="panel-title">
          <span className="panel-icon"><Building2 size={16} /></span>
          <div>
            <h2>CSV &amp; KML static facility registry</h2>
            <small>{summary ? `${summary.csvRows} CSV rows + ${summary.totalKmlPlacemarks} KML placemarks · UNVERIFIED · contacts redacted` : 'Loaded from workspace .csv and .kml files'}</small>
          </div>
        </div>
        <div className="facility-filters">
          <input aria-label="Search CSV and KML facilities" placeholder="Filter by name, ward, or address" value={query} onChange={(e) => setQuery(e.target.value)} />
          <select aria-label="Filter facility category" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="ALL">All records ({summary?.totalRegistryRecords || 0})</option>
            <option value="MAJOR_HOSPITAL">Major hospitals (KML+CSV)</option>
            <option value="PERIPHERAL_HOSPITAL">Peripheral hospitals (KML+CSV)</option>
            <option value="MATERNITY_HOME">Maternity homes (excluded)</option>
            <option value="DISPENSARY">Dispensaries (excluded)</option>
            <option value="VETERINARY">Veterinary (excluded)</option>
            <option value="UNVERIFIED_MIXED">Unverified mixed (excluded)</option>
            <option value="SPECIALTY_NON_EMERGENCY">Specialty non-emergency (excluded)</option>
            <option value="MISSING_COORDINATES">Missing coordinates ({summary?.unresolvedCoordinates?.length || 0})</option>
          </select>
        </div>
      </div>
      <div className="facility-table">
        {rows.slice(0, 15).map((item) => (
          <div className="facility-row" key={item.hospitalId}>
            <div><b>{item.name}</b><small>{item.ward ? `Ward ${item.ward} · ` : ''}{item.address || 'No address listed'}</small></div>
            <div>
              <span className={'facility-badge ' + (item.eligibleForEmergencyDispatch ? 'eligible' : 'excluded')}>{item.facilityCategory.replaceAll('_', ' ')}</span>
              <small>{item.eligibleForEmergencyDispatch ? 'Emergency eligible' : 'Excluded from emergency dispatch'}</small>
            </div>
            <div>
              <b>{item.lat != null && item.lng != null ? `${item.lat.toFixed(4)}, ${item.lng.toFixed(4)}` : item.coordinateStatus.replaceAll('_', ' ')}</b>
              <small>{item.listedTotalBeds != null ? `${item.listedTotalBeds} listed beds (ref)` : 'No listed bed count'}</small>
            </div>
            <div>
              <small>{item.sourceReference?.file} #{item.sourceReference?.recordId}</small>
              <small>{item.sourceReference?.linkedKmlReference ? `Linked: ${item.sourceReference.linkedKmlReference.file} #${item.sourceReference.linkedKmlReference.objectId}` : item.verification}</small>
            </div>
          </div>
        ))}
        {!rows.length && <div className="empty-state"><span>No matching CSV/KML records.</span></div>}
      </div>
      {total > 15 && <small className="muted">Showing 15 of {total} matching static reference records. Personal contact fields are excluded.</small>}
    </section>
  )
}
