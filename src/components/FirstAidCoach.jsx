import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, HeartPulse, Pause, Volume2 } from 'lucide-react'
import { FIRST_AID_GUIDES } from '../data/firstAidGuides'

export function FirstAidCoach({ lang = 'en', onChangeLang, initialGuideId = 'not_breathing', t }) {
  const [guideId, setGuideId] = useState(initialGuideId)
  const [stepIdx, setStepIdx] = useState(0)
  const [speaking, setSpeaking] = useState(false)
  const [beatActive, setBeatActive] = useState(false)
  const [voiceNote, setVoiceNote] = useState('')
  const beatTimerRef = useRef(null)
  const audioCtxRef = useRef(null)

  const guide = FIRST_AID_GUIDES.find((g) => g.id === guideId) || FIRST_AID_GUIDES[0]
  const steps = guide.steps[lang] || guide.steps.en
  const currentStep = steps[Math.min(stepIdx, steps.length - 1)]

  const stopVoice = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
    setSpeaking(false)
  }

  const stopBeat = () => {
    if (beatTimerRef.current) {
      clearInterval(beatTimerRef.current)
      beatTimerRef.current = null
    }
    setBeatActive(false)
  }

  useEffect(() => () => {
    stopVoice()
    stopBeat()
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {})
    }
  }, [])

  const speakStep = () => {
    if (speaking) {
      stopVoice()
      return
    }
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setVoiceNote('Offline voice readout is not available in this browser.')
      return
    }
    setVoiceNote('')
    const synthesis = window.speechSynthesis
    const speechLocale = t?.speechLang || (lang === 'hi' ? 'hi-IN' : lang === 'mr' ? 'mr-IN' : 'en-IN')
    const voices = synthesis.getVoices()
    const primaryLanguage = speechLocale.split('-')[0].toLowerCase()
    const voice = voices.find((item) => item.lang?.toLowerCase() === speechLocale.toLowerCase())
      || voices.find((item) => item.lang?.toLowerCase().split(/[-_]/)[0] === primaryLanguage)

    if (lang === 'mr' && !voice) {
      setVoiceNote(voices.length ? (t?.voiceUnavailable || 'No Marathi speech voice is available on this device.') : (t?.voiceLoading || 'Speech voices are still loading. Try again in a moment.'))
      return
    }

    synthesis.cancel()
    const utter = new window.SpeechSynthesisUtterance(currentStep)
    utter.lang = speechLocale
    if (voice) utter.voice = voice
    utter.rate = 0.95
    utter.onend = () => setSpeaking(false)
    utter.onerror = () => {
      setSpeaking(false)
      setVoiceNote(t?.voiceError || 'The device speech voice could not play. Check its voice settings and volume.')
    }
    setSpeaking(true)
    synthesis.speak(utter)
  }

  const playClick = () => {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext
      if (!Ctx) return
      if (!audioCtxRef.current) audioCtxRef.current = new Ctx()
      const ctx = audioCtxRef.current
      if (ctx.state === 'suspended') void ctx.resume()
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(660, ctx.currentTime)
      gain.gain.setValueAtTime(0.24, ctx.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start()
      osc.stop(ctx.currentTime + 0.085)
    } catch {
      /* ignore audio context restrictions */
    }
  }

  const toggleBeat = () => {
    if (beatActive) {
      stopBeat()
      return
    }
    playClick()
    setBeatActive(true)
    // 110 pushes per minute = 545 ms interval
    beatTimerRef.current = setInterval(playClick, 545)
  }

  return (
    <section className="coach-card" aria-label={t?.firstAidCoach || 'First-aid coach'}>
      <div className="coach-head">
        <div className="coach-title-wrap">
          <span className="coach-icon"><HeartPulse size={18} /></span>
          <div>
            <h3>{t?.firstAidCoach || 'First-aid coach'}</h3>
            <small>{t?.spokenOffline || 'Spoken step by step · works offline'}</small>
          </div>
        </div>
        {onChangeLang && (
          <div className="coach-langs">
            {['en', 'hi', 'mr'].map((code) => (
              <button
                key={code}
                type="button"
                className={'pill-btn ' + (lang === code ? 'active' : '')}
                onClick={() => { stopVoice(); onChangeLang(code) }}
              >
                {code === 'en' ? 'EN' : code === 'hi' ? 'हिन्दी' : 'मराठी'}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="coach-tabs">
        {FIRST_AID_GUIDES.map((g) => (
          <button
            key={g.id}
            type="button"
            className={'coach-tab ' + (guideId === g.id ? 'active' : '')}
            onClick={() => { stopVoice(); setGuideId(g.id); setStepIdx(0) }}
          >
            {g.badge[lang] || g.badge.en}
          </button>
        ))}
      </div>

      <div className="coach-body">
        <div className="coach-step-meta">
          <b>{guide.title[lang] || guide.title.en}</b>
          <span>{stepIdx + 1}/{steps.length}</span>
        </div>
        <div className="coach-dots">
          {steps.map((_, idx) => (
            <span key={idx} className={idx === stepIdx ? 'active' : idx < stepIdx ? 'done' : ''} />
          ))}
        </div>
        <p className="coach-step-text">{currentStep}</p>

        {guide.hasCprBeat && (
          <button
            type="button"
            className={'cpr-beat-btn ' + (beatActive ? 'beating' : '')}
            onClick={toggleBeat}
          >
            <span className="cpr-dot" />
            {beatActive ? (t?.cprBeatActive || 'Push to the beat (110/min)') : (t?.startCprBeat || 'Start CPR beat (110/min)')}
          </button>
        )}

        <div className="coach-controls">
          <button
            type="button"
            className="outline-button"
            disabled={stepIdx === 0}
            onClick={() => { stopVoice(); setStepIdx((i) => Math.max(0, i - 1)) }}
          >
            <ChevronLeft size={16} />
          </button>
          <button type="button" className="primary-button coach-speak-btn" onClick={speakStep}>
            {speaking ? <Pause size={15} /> : <Volume2 size={15} />}
            {speaking ? (t?.pauseVoice || 'Pause voice') : (t?.readAloud || 'Read aloud')}
          </button>
          <button
            type="button"
            className="outline-button"
            disabled={stepIdx >= steps.length - 1}
            onClick={() => { stopVoice(); setStepIdx((i) => Math.min(steps.length - 1, i + 1)) }}
          >
            <ChevronRight size={16} />
          </button>
        </div>
        {voiceNote && <small className="coach-note">{voiceNote}</small>}
        <small className="coach-disclaimer">Prototype demo guidance (pending clinician review). In a real emergency call 108.</small>
      </div>
    </section>
  )
}
