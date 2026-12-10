import { useState } from 'react'
import { MessageSquare, Send, X } from 'lucide-react'

const PRESETS = [
  { label: 'Coded SOS (app SMS mode)', text: 'GH1|ACC|2|NR|19.0178,72.8478|#MUM-SMS1' },
  { label: 'Plain text, English', text: 'accident near dadar tt circle, 2 injured, not responding' },
  { label: 'Plain text, Hindi / Hinglish', text: 'sion circle ke paas durghatna, 3 ghayal, behosh hai, khoon beh raha' },
  { label: 'Plain text, Marathi', text: 'bandra station javal apghat, 1 jakhmi, shwas nahi' },
  { label: 'Crew: GH ALS-1 ONSCENE', text: 'GH ALS-1 ONSCENE' },
]

export function SmsSimulatorModal({ open, onClose, apiBase, onDelivered, initialText = '' }) {
  const [text, setText] = useState(initialText || PRESETS[1].text)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')

  if (!open) return null

  const sendSms = async (e) => {
    e?.preventDefault()
    if (!text.trim()) return
    setBusy(true)
    setError('')
    setResult(null)
    try {
      const res = await fetch(apiBase + '/api/public/sms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text.trim() }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'SMS gateway error')
      setResult(data)
      onDelivered?.(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="SMS gateway simulator">
      <div className="sms-modal">
        <div className="sms-modal-head">
          <div className="sms-head-title">
            <span className="sms-badge"><MessageSquare size={16} /></span>
            <div>
              <b>SMS simulator</b>
              <small>+91-108-GH-GATEWAY · Mumbai simulated SMS webhook</small>
            </div>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>

        <p className="sms-explain">
          Send an SMS to ReadyRoute Mumbai 108. It routes through the same parser &amp; dispatch pipeline as a real SMS gateway — supporting Coded SOS, English, Hindi/Hinglish, Marathi, and Crew status texts.
        </p>

        <div className="sms-presets">
          {PRESETS.map((p) => (
            <button key={p.label} type="button" className="sms-preset-chip" onClick={() => setText(p.text)}>
              {p.label}
            </button>
          ))}
        </div>

        <form className="sms-compose" onSubmit={sendSms}>
          <textarea
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Type an SMS (e.g. accident near sion circle, 2 injured)"
          />
          <button className="primary-button" type="submit" disabled={busy || !text.trim()}>
            <Send size={15} />
            {busy ? 'Sending…' : 'Send SMS'}
          </button>
        </form>

        {error && <div className="inline-error">{error}</div>}
        {result && (
          <div className="sms-result">
            {result.kind === 'CREW_STATUS' ? (
              <>
                <b>Crew SMS processed · {result.unitCode}</b>
                <span>Emergency {result.emergencyId} updated to <b>{result.status}</b></span>
              </>
            ) : (
              <>
                <b>{result.merged ? 'Merged into active incident' : 'SOS received via ' + result.channel} · {result.emergencyId}</b>
                <span>Location: {result.parsedLocation} · Priority: {result.priority?.level} ({result.priority?.label})</span>
                {result.dispatch?.unitCode && <span>Dispatched {result.dispatch.unitCode} (ETA {result.dispatch.etaMinutes}m) → {result.hospital?.name || 'Searching hospital'}</span>}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
