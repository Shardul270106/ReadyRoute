import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { BrowserRouter, Link, NavLink, Route, Routes, useNavigate } from 'react-router-dom'
import { io } from 'socket.io-client'
import { Activity, Ambulance, ArrowRight, Building2, HeartPulse, Hospital, LayoutDashboard, LogOut, Phone, ShieldCheck, Siren } from 'lucide-react'
import 'leaflet/dist/leaflet.css'
import './App.css'
import './TrackingMap.css'
import './ReadyRouteTheme.css'
import { LANGS } from './data/translations'

const PublicPortal = lazy(() => import('./pages/PublicPortal').then((module) => ({ default: module.PublicPortal })))
const TrackingStandalone = lazy(() => import('./pages/PublicPortal').then((module) => ({ default: module.TrackingStandalone })))
const CommandPortal = lazy(() => import('./pages/CommandPortal').then((module) => ({ default: module.CommandPortal })))
const CrewPortal = lazy(() => import('./pages/CrewPortal').then((module) => ({ default: module.CrewPortal })))
const HospitalPortal = lazy(() => import('./pages/HospitalPortal').then((module) => ({ default: module.HospitalPortal })))
const AdminPortal = lazy(() => import('./pages/AdminPortal').then((module) => ({ default: module.AdminPortal })))

const API = import.meta.env.VITE_API_URL || 'http://localhost:4000'
const rolePaths = { COMMAND: '/command', CREW: '/crew', HOSPITAL: '/hospital', ADMIN: '/admin' }
const roleNames = { COMMAND: 'Command Center', CREW: 'Ambulance Crew', HOSPITAL: 'Hospital ER', ADMIN: 'Admin Console' }

async function api(path, { token, ...options } = {}) {
  const response = await fetch(API + path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      ...options?.headers,
    },
  })
  const body = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(body.error || 'Unable to complete request.')
  return body
}

const readSession = () => {
  try { return JSON.parse(localStorage.getItem('gh-session') || 'null') } catch { return null }
}

function LiveClock() {
  const [time, setTime] = useState(() => new Date().toLocaleTimeString('en-IN'))
  useEffect(() => {
    const id = setInterval(() => setTime(new Date().toLocaleTimeString('en-IN')), 1000)
    return () => clearInterval(id)
  }, [])
  return <span className="live-clock-pill"><i className="green-dot" /> Live · {time}</span>
}

function StaffShell({ role, ctx, children }) {
  const navigate = useNavigate()
  useEffect(() => {
    if (!ctx.session?.token || (ctx.session?.user?.role !== role && ctx.session?.user?.role !== 'ADMIN' && role !== 'ADMIN')) {
      navigate('/login')
    }
  }, [ctx.session, role, navigate])

  if (!ctx.session?.token) return null
  if (!ctx.snapshot) {
    return <div className="loading-page"><Activity className="spin" /> Connecting to Mumbai 108 response network…</div>
  }

  return (
    <div className="gh-staff-shell">
      <div className="gh-proto-strip">
        <span><ShieldCheck size={13} /> {ctx.t.prototypeBanner}</span>
        <span>Mumbai CSV + KML registry · Synthetic live capacity</span>
      </div>
      <header className="gh-staff-header">
        <Link to="/" className="gh-brand-btn">
          <span className="gh-logo-mark"><HeartPulse size={18} /></span>
          <span>
            <b>ReadyRoute</b>
            <small>{roleNames[role]} · India 108 Mumbai</small>
          </span>
        </Link>

        <nav className="staff-top-nav" aria-label="Portals">
          <NavLink to="/" className="stn-link"><Siren size={14} /> Public SOS</NavLink>
          <NavLink to="/command" className={({ isActive }) => 'stn-link ' + (isActive ? 'active' : '')}><LayoutDashboard size={14} /> Command</NavLink>
          <NavLink to="/crew" className={({ isActive }) => 'stn-link ' + (isActive ? 'active' : '')}><Ambulance size={14} /> Crew</NavLink>
          <NavLink to="/hospital" className={({ isActive }) => 'stn-link ' + (isActive ? 'active' : '')}><Hospital size={14} /> Hospital ER</NavLink>
          <NavLink to="/admin" className={({ isActive }) => 'stn-link ' + (isActive ? 'active' : '')}><Building2 size={14} /> Admin</NavLink>
        </nav>

        <div className="staff-hdr-right">
          <LiveClock />
          <a className="call-108-pill" href="tel:108"><Phone size={13} /> 108</a>
          <button type="button" className="icon-button" onClick={ctx.signOut} title="Sign out"><LogOut size={16} /></button>
        </div>
      </header>
      <main className="staff-stage">{children}</main>
    </div>
  )
}

function LoginPage({ ctx }) {
  const navigate = useNavigate()
  const [unitCode, setUnitCode] = useState('')
  const [hospitalId, setHospitalId] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const enter = async (role, extra = {}) => {
    setBusy(true)
    setError('')
    try {
      const path = await ctx.signIn(role, extra)
      navigate(path)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="login-page">
      <div className="login-card">
        <Link to="/" className="back-link">← Back to ReadyRoute Mumbai 108</Link>
        <div className="brand-mark large"><HeartPulse size={25} /></div>
        <div className="section-kicker">MUMBAI 108 · RESPONDER PORTALS</div>
        <h1>Who is responding?</h1>
        <p>Select a staff workspace. Simulated Mumbai 108 demonstration mode.</p>

        <button type="button" className="portal-choice" disabled={busy} onClick={() => enter('COMMAND')}>
          <span className="portal-choice-icon"><LayoutDashboard size={18} /></span>
          <span><b>Command Center</b><small>Live Mumbai map, AI triage, MCI &amp; dispatch</small></span>
          <ArrowRight size={16} />
        </button>

        <div className="login-select-block">
          <label>Ambulance Crew (choose unit)</label>
          <select value={unitCode} onChange={(e) => { setUnitCode(e.target.value); if (e.target.value) void enter('CREW', { unitCode: e.target.value }) }}>
            <option value="">Choose your Mumbai 108 unit…</option>
            {(ctx.bootstrap?.fleet || []).map((u) => (
              <option key={u.unitCode} value={u.unitCode}>{u.unitCode} ({u.serviceLevel}) · {u.hub}</option>
            ))}
          </select>
        </div>

        <div className="login-select-block">
          <label>Hospital ER (choose Mumbai hospital)</label>
          <select value={hospitalId} onChange={(e) => { setHospitalId(e.target.value); if (e.target.value) void enter('HOSPITAL', { hospitalId: e.target.value }) }}>
            <option value="">Choose your Mumbai hospital…</option>
            {(ctx.bootstrap?.hospitals || []).map((h) => (
              <option key={h.hospitalId} value={h.hospitalId}>{h.name} (Ward {h.ward})</option>
            ))}
          </select>
        </div>

        <button type="button" className="portal-choice" disabled={busy} onClick={() => enter('ADMIN')}>
          <span className="portal-choice-icon"><Building2 size={18} /></span>
          <span><b>Admin Console</b><small>KPIs, Mumbai blind spots, CSV/KML registry, audit log</small></span>
          <ArrowRight size={16} />
        </button>

        {error && <div className="inline-error">{error}</div>}
      </div>
    </main>
  )
}

function App() {
  const [lang, setLang] = useState(localStorage.getItem('gh-lang') || 'en')
  const [session, setSession] = useState(readSession)
  const [snapshot, setSnapshot] = useState(null)
  const [health, setHealth] = useState(null)
  const [bootstrap, setBootstrap] = useState(null)
  const t = LANGS[lang] || LANGS.en

  const setLanguage = (code) => {
    setLang(code)
    localStorage.setItem('gh-lang', code)
  }

  const refresh = useCallback(async () => {
    try {
      const [h, b] = await Promise.all([api('/api/health'), api('/api/public/bootstrap')])
      setHealth(h)
      setBootstrap(b)
      if (session?.token) {
        setSnapshot(await api('/api/staff/snapshot', { token: session.token }))
      }
    } catch (error) {
      if (error.message.includes('session')) {
        localStorage.removeItem('gh-session')
        setSession(null)
      }
    }
  }, [session])

  useEffect(() => {
    let active = true
    const run = async () => {
      try {
        const [h, b] = await Promise.all([api('/api/health'), api('/api/public/bootstrap')])
        if (!active) return
        setHealth(h)
        setBootstrap(b)
        if (session?.token) {
          const snap = await api('/api/staff/snapshot', { token: session.token })
          if (active) setSnapshot(snap)
        }
      } catch (error) {
        if (active && error.message.includes('session')) {
          localStorage.removeItem('gh-session')
          setSession(null)
        }
      }
    }
    void run()
    const timer = setInterval(() => { void run() }, 5000)
    return () => { active = false; clearInterval(timer) }
  }, [session])

  useEffect(() => {
    if (!session?.token) return undefined
    const socket = io(API, { auth: { token: session.token }, transports: ['websocket', 'polling'] })
    socket.on('state:tick', refresh)
    socket.on('state:updated', refresh)
    socket.on('emergency:created', refresh)
    socket.on('beds:updated', refresh)
    socket.on('hospital:prealert', refresh)
    return () => socket.disconnect()
  }, [session, refresh])

  const signIn = async (role, extra = {}) => {
    const result = await api('/api/auth/demo', {
      method: 'POST',
      body: JSON.stringify({ role, ...extra }),
    })
    const next = { token: result.token, user: result.user }
    localStorage.setItem('gh-session', JSON.stringify(next))
    setSession(next)
    setSnapshot(await api('/api/staff/snapshot', { token: result.token }))
    return rolePaths[role]
  }

  const signOut = () => {
    localStorage.removeItem('gh-session')
    setSession(null)
    setSnapshot(null)
  }

  const ctx = { lang, t, setLanguage, session, snapshot, health, bootstrap, refresh, signIn, signOut, api, apiBase: API }

  return (
    <BrowserRouter>
      <Suspense fallback={<div className="loading-page">Loading ReadyRoute…</div>}>
        <Routes>
          <Route path="/" element={<PublicPortal ctx={ctx} />} />
          <Route path="/report" element={<PublicPortal ctx={ctx} initialMode="SOS_WIZARD" />} />
          <Route path="/first-aid" element={<PublicPortal ctx={ctx} initialMode="FIRST_AID" />} />
          <Route path="/track/:id" element={<TrackingStandalone ctx={ctx} />} />
          <Route path="/login" element={<LoginPage ctx={ctx} />} />
          <Route path="/command" element={<StaffShell role="COMMAND" ctx={ctx}><CommandPortal ctx={ctx} /></StaffShell>} />
          <Route path="/command/emergencies/:id" element={<StaffShell role="COMMAND" ctx={ctx}><CommandPortal ctx={ctx} /></StaffShell>} />
          <Route path="/crew" element={<StaffShell role="CREW" ctx={ctx}><CrewPortal ctx={ctx} /></StaffShell>} />
          <Route path="/hospital" element={<StaffShell role="HOSPITAL" ctx={ctx}><HospitalPortal ctx={ctx} /></StaffShell>} />
          <Route path="/admin" element={<StaffShell role="ADMIN" ctx={ctx}><AdminPortal ctx={ctx} /></StaffShell>} />
          <Route path="*" element={<PublicPortal ctx={ctx} />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}

export default function AppRoot() {
  return <App />
}
