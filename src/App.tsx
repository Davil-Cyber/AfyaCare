import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Activity, AlertCircle, ArrowRight, Bell, CalendarDays, ChevronRight,
  ClipboardPlus, Download, FileText, HeartPulse, House, Hospital, Menu,
  MessageCircle, Pill, Search, ShieldCheck, Stethoscope, Target, Thermometer,
  Upload, User, Weight, X, Zap,
} from 'lucide-react'
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { isSupabaseConfigured, supabase } from './lib/supabase'
import { usePatientCollection } from './lib/patientData'
import { usePatientNotifications } from './lib/usePatientNotifications'
import './App.css'

type Page = 'Dashboard' | 'Medications' | 'Vitals' | 'Symptoms' | 'Records' | 'Goals' | 'Assistant' | 'Facilities' | 'BMI' | 'Appointments' | 'Analytics'

const pages: { name: Page; icon: typeof House }[] = [
  { name: 'Dashboard', icon: House },
  { name: 'Medications', icon: Pill },
  { name: 'Vitals', icon: HeartPulse },
  { name: 'Symptoms', icon: Activity },
  { name: 'Records', icon: FileText },
  { name: 'Goals', icon: Target },
  { name: 'Assistant', icon: MessageCircle },
  { name: 'Facilities', icon: Hospital },
  { name: 'BMI', icon: Weight },
  { name: 'Appointments', icon: CalendarDays },
  { name: 'Analytics', icon: BarChart as unknown as typeof House },
]

const vitalData = [
  { day: 'Mon', systolic: 118, diastolic: 76, heart: 72, oxygen: 98, temperature: 36.6 },
  { day: 'Tue', systolic: 122, diastolic: 79, heart: 75, oxygen: 98, temperature: 36.7 },
  { day: 'Wed', systolic: 120, diastolic: 78, heart: 74, oxygen: 97, temperature: 36.5 },
  { day: 'Thu', systolic: 116, diastolic: 75, heart: 71, oxygen: 99, temperature: 36.6 },
  { day: 'Fri', systolic: 119, diastolic: 77, heart: 73, oxygen: 98, temperature: 36.8 },
  { day: 'Sat', systolic: 121, diastolic: 80, heart: 76, oxygen: 98, temperature: 36.7 },
  { day: 'Sun', systolic: 118, diastolic: 76, heart: 72, oxygen: 99, temperature: 36.6 },
]

function readStore<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key)
    return value ? JSON.parse(value) : fallback
  } catch {
    return fallback
  }
}

function App() {
  const [sessionUser, setSessionUser] = useState<{ name: string } | null>(null)
  const [authLoading, setAuthLoading] = useState(isSupabaseConfigured)
  const [recoveryMode, setRecoveryMode] = useState(false)
  const [authError, setAuthError] = useState<string | null>(null)
  const [page, setPage] = useState<Page>('Dashboard')
  const [menuOpen, setMenuOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const { notifications, unreadCount, error: notificationError, markRead } = usePatientNotifications()
  const demoAuthed = !isSupabaseConfigured && localStorage.getItem('afya-session') === 'yes'

  useEffect(() => {
    if (!supabase) return
    let active = true
    const setUserFromSession = (user: { user_metadata: Record<string, unknown>; email?: string } | null) => {
      setSessionUser(user ? {
        name: typeof user.user_metadata.full_name === 'string'
          ? user.user_metadata.full_name
          : user.email?.split('@')[0] ?? 'Patient',
      } : null)
    }
    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return
      if (error) setAuthError(`Unable to restore your secure session: ${error.message}`)
      setUserFromSession(data.session?.user ?? null)
      setAuthLoading(false)
    }).catch(error => {
      if (!active) return
      setAuthError(`Unable to restore your secure session: ${error instanceof Error ? error.message : 'the server could not be reached'}`)
      setAuthLoading(false)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, currentSession) => {
      setUserFromSession(currentSession?.user ?? null)
      if (event === 'PASSWORD_RECOVERY') setRecoveryMode(true)
      setAuthLoading(false)
    })
    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  const authed = isSupabaseConfigured ? sessionUser !== null : demoAuthed
  const profile = isSupabaseConfigured
    ? { name: sessionUser?.name ?? 'Patient' }
    : readStore('afya-profile', { name: 'Alex Mwangi', age: 34, email: 'alex@example.com' })

  if (authLoading) return <div className="loading-screen" role="status">Restoring your secure session…</div>
  if (recoveryMode) return <PasswordRecovery onComplete={() => setRecoveryMode(false)} />
  if (!authed) return <Login />

  const navigate = (next: Page) => {
    setPage(next)
    setMenuOpen(false)
  }
  const signOut = async () => {
    if (supabase) {
      try {
        const { error } = await supabase.auth.signOut()
        if (error) setAuthError(`Could not sign out: ${error.message}`)
      } catch (signOutError) {
        setAuthError(`Could not sign out: ${signOutError instanceof Error ? signOutError.message : 'the server could not be reached'}`)
      }
    } else {
      localStorage.removeItem('afya-session')
      window.location.reload()
    }
  }

  return (
    <div className="app-shell">
      <aside className={menuOpen ? 'sidebar open' : 'sidebar'}>
        <div className="brand">
          <div className="brand-mark"><HeartPulse size={22} /></div>
          <div><strong>Afya</strong><span>Care</span></div>
          <button className="icon-button sidebar-close" onClick={() => setMenuOpen(false)} aria-label="Close menu"><X size={18} /></button>
        </div>
        <nav>
          {pages.map(({ name, icon: Icon }) => (
            <button key={name} className={page === name ? 'nav-item active' : 'nav-item'} onClick={() => navigate(name)}>
              <Icon size={19} /><span>{name}</span>
              {name === 'Assistant' && <em>AI</em>}
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="profile-mini">
            <div className="avatar">{profile.name.split(' ').map(x => x[0]).join('').slice(0, 2)}</div>
            <div><strong>{profile.name}</strong><span>Patient</span></div>
          </div>
          <button className="logout" onClick={() => { void signOut() }}>Sign out</button>
        </div>
      </aside>
      {menuOpen && <button className="backdrop" aria-label="Close menu" onClick={() => setMenuOpen(false)} />}

      <main>
        <header className="topbar">
          <button className="icon-button menu-button" onClick={() => setMenuOpen(true)} aria-label="Open menu"><Menu size={22} /></button>
          <div className="search"><Search size={18} /><input aria-label="Search" placeholder="Search your health data" /></div>
          <div className="notification-control">
            <button className="icon-button" aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`} onClick={() => setNotificationsOpen(open => !open)}><Bell size={19} />{unreadCount > 0 && <i />}</button>
            {notificationsOpen && <div className="notification-panel">
              <strong>Notifications</strong>
              {notificationError && <p className="form-error" role="alert">{notificationError}</p>}
              {!isSupabaseConfigured && <p className="empty-state">Connect Supabase to enable secure notifications.</p>}
              {isSupabaseConfigured && notifications.length === 0 && !notificationError && <p className="empty-state">You’re all caught up.</p>}
              {notifications.map(item => <button className={item.read_at ? 'notification-item read' : 'notification-item'} key={item.id} onClick={() => { void markRead(item.id) }}>
                <b>{item.title}</b><span>{item.body}</span><small>{new Date(item.created_at).toLocaleString()}</small>
              </button>)}
            </div>}
          </div>
          <div className="top-avatar">{profile.name[0]}</div>
        </header>
        <div className="content">
          {authError && <p className="form-error" role="alert">{authError}</p>}
          {page === 'Dashboard' && <Dashboard navigate={navigate} profile={profile} />}
          {page === 'Medications' && <Medications />}
          {page === 'Vitals' && <Vitals />}
          {page === 'Symptoms' && <Symptoms />}
          {page === 'Records' && <Records />}
          {page === 'Goals' && <Goals />}
          {page === 'Assistant' && <Assistant />}
          {page === 'Facilities' && <Facilities />}
          {page === 'BMI' && <BMI />}
          {page === 'Appointments' && <Appointments />}
          {page === 'Analytics' && <Analytics />}
        </div>
      </main>
    </div>
  )
}

function Login() {
  const [email, setEmail] = useState('alex@example.com')
  const [password, setPassword] = useState('demo1234')
  const [fullName, setFullName] = useState('')
  const [busy, setBusy] = useState(false)
  const [registering, setRegistering] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setNotice(null)
    if (supabase) {
      try {
        if (resetting) {
          const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin })
          if (resetError) setError(resetError.message)
          else setNotice('If this email has an account, a password reset link has been sent.')
          setBusy(false)
          return
        }
        const { error: authError, data } = registering
          ? await supabase.auth.signUp({ email, password, options: { data: { full_name: fullName } } })
          : await supabase.auth.signInWithPassword({ email, password })
        if (authError) {
          setError(authError.message)
        } else if (registering && !data.session) {
          setNotice('Account created. Check your email to confirm your address, then sign in.')
          setRegistering(false)
        }
      } catch (authError) {
        setError(authError instanceof Error ? authError.message : 'The authentication server could not be reached.')
      } finally {
        setBusy(false)
      }
      return
    }
    window.setTimeout(() => {
      localStorage.setItem('afya-session', 'yes')
      window.location.reload()
    }, 350)
  }
  return (
    <div className="login-page">
      <div className="login-brand"><div className="brand-mark"><HeartPulse size={26} /></div><strong>Afya</strong><span>Care</span></div>
      <form className="login-card" onSubmit={submit}>
        <div className="login-icon"><ShieldCheck size={30} /></div>
        <h1>{resetting ? 'Reset your password' : registering ? 'Create your account' : 'Welcome back'}</h1>
        <p>{resetting ? 'We’ll email you a secure password reset link' : registering ? 'Your health information is private to your account' : 'Sign in to access your health dashboard'}</p>
        {registering && !resetting && <label>Full name<input value={fullName} onChange={e => setFullName(e.target.value)} required /></label>}
        <label>Email address<input type="email" value={email} onChange={e => setEmail(e.target.value)} required /></label>
        {!resetting && <label>Password<input type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength={8} /></label>}
        {error && <p className="form-error" role="alert">{error}</p>}
        {notice && <p className="form-notice" role="status">{notice}</p>}
        <button className="primary-button" disabled={busy}>{busy ? 'Please wait…' : resetting ? 'Send reset link' : registering ? 'Create account' : 'Sign in'} <ArrowRight size={17} /></button>
        {isSupabaseConfigured && !registering && <button className="auth-toggle" type="button" onClick={() => { setResetting(!resetting); setError(null); setNotice(null) }}>{resetting ? 'Back to sign in' : 'Forgot password?'}</button>}
        {!resetting && <button className="auth-toggle" type="button" onClick={() => { setRegistering(!registering); setError(null); setNotice(null) }}>{registering ? 'Already have an account? Sign in' : 'New to Afya Care? Create an account'}</button>}
        {!isSupabaseConfigured &&         <div className="demo-note"><ShieldCheck size={16} /> Local demo mode — use any valid email and 8+ characters</div>}
      </form>
    </div>
  )
}

function PasswordRecovery({ onComplete }: { onComplete: () => void }) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!supabase) return
    setBusy(true)
    setError(null)
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password })
      if (updateError) setError(updateError.message)
      else onComplete()
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : 'Could not update your password.')
    } finally {
      setBusy(false)
    }
  }
  return <div className="login-page"><div className="login-brand"><div className="brand-mark"><HeartPulse size={26}/></div><strong>Afya</strong><span>Care</span></div><form className="login-card" onSubmit={submit}><div className="login-icon"><ShieldCheck size={30}/></div><h1>Choose a new password</h1><p>Use at least eight characters.</p><label>New password<input type="password" value={password} onChange={event=>setPassword(event.target.value)} minLength={8} required/></label>{error&&<p className="form-error" role="alert">{error}</p>}<button className="primary-button" disabled={busy}>{busy?'Updating…':'Update password'} <ArrowRight size={17}/></button></form></div>
}

function PageHeader({ eyebrow, title, action }: { eyebrow: string; title: string; action?: React.ReactNode }) {
  return <div className="page-header"><div><span>{eyebrow}</span><h1>{title}</h1></div>{action}</div>
}

function Dashboard({ navigate, profile }: { navigate: (page: Page) => void; profile: { name: string } }) {
  const { items: vitals, loading: vitalsLoading, error: vitalsError } = usePatientCollection('vital', 'afya-vitals', vitalData)
  const { items: medications, loading: medsLoading, error: medsError } = usePatientCollection('medication', 'afya-meds', [
    { name: 'Amoxicillin', dose: '500 mg', schedule: 'Three times daily', time: '8:00 AM · 2:00 PM · 8:00 PM', status: 'Active' },
    { name: 'Vitamin D3', dose: '1000 IU', schedule: 'Once daily', time: '9:00 AM', status: 'Active' },
  ])
  const { items: appointments, loading: appointmentsLoading, error: appointmentsError } = usePatientCollection('appointment', 'afya-appts', [{doctor:'Dr. Daniel Omondi',specialty:'Cardiology',date:'20 Dec 2026',time:'10:30 AM'}])
  const { items: goals, loading: goalsLoading, error: goalsError } = usePatientCollection('goal', 'afya-goals', [{title:'Walk 8,000 steps',progress:72,target:'31 Dec 2026',note:'5,760 of 8,000 steps'},{title:'Drink 2 litres of water',progress:60,target:'31 Dec 2026',note:'1.2 of 2 litres'}])
  const reading = isSupabaseConfigured ? vitals[0] : vitals[vitals.length - 1]
  const trendData = isSupabaseConfigured ? [...vitals].reverse() : vitals
  const appointment = appointments[0]
  const [today] = useState(() => new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }))
  return (
    <>
      <div className="welcome">
        <div><span>{today}</span><h1>Good morning, {profile.name.split(' ')[0]} <span>👋</span></h1><p>Here is your health overview for today.</p></div>
        <button className="outline-button" onClick={() => navigate('Appointments')}><CalendarDays size={17} /> Book appointment</button>
      </div>
      {[vitalsError, medsError, appointmentsError, goalsError].filter(Boolean).map((message, index) => <p className="form-error" role="alert" key={index}>{message}</p>)}
      <div className="stats-grid">
        <StatCard icon={<HeartPulse />} tone="coral" label="Blood pressure" value={reading ? `${reading.systolic}/${reading.diastolic}` : '—'} unit="mmHg" detail={reading ? 'Latest reading' : 'No reading yet'} />
        <StatCard icon={<Zap />} tone="blue" label="Heart rate" value={reading ? String(reading.heart) : '—'} unit="bpm" detail={reading ? 'Latest reading' : 'No reading yet'} />
        <StatCard icon={<Thermometer />} tone="amber" label="Temperature" value={reading?.temperature ? String(reading.temperature) : '—'} unit="°C" detail={reading?.temperature ? 'Latest reading' : 'No reading yet'} />
        <StatCard icon={<Activity />} tone="teal" label="Oxygen saturation" value={reading ? String(reading.oxygen) : '—'} unit="%" detail={reading ? 'Latest reading' : 'No reading yet'} />
      </div>
      <div className="dashboard-grid">
        <section className="card chart-card">
          <CardTitle title="Vital trends" action={<select aria-label="Vital trend range"><option>7 days</option><option>30 days</option></select>} />
          {vitalsLoading ? <p className="data-state">Loading your private health data…</p> : trendData.length === 0 ? <p className="empty-state">Record a vital reading to see your trend.</p> : <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={trendData}>
              <defs><linearGradient id="bp" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#0ea5a0" stopOpacity={0.25}/><stop offset="95%" stopColor="#0ea5a0" stopOpacity={0}/></linearGradient></defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#edf1f2" />
              <XAxis dataKey="day" axisLine={false} tickLine={false} />
              <YAxis axisLine={false} tickLine={false} width={32} />
              <Tooltip />
              <Area type="monotone" dataKey="systolic" stroke="#0ea5a0" strokeWidth={3} fill="url(#bp)" />
            </AreaChart>
          </ResponsiveContainer>}
        </section>
        <section className="card">
          <CardTitle title="Medication reminder" action={<button className="text-button" onClick={() => navigate('Medications')}>View all</button>} />
          {medsLoading ? <p className="data-state">Loading your medication list…</p> : medications[0] ? <div className="medication-next">
            <div className="pill-icon"><Pill size={22} /></div>
            <div><strong>{medications[0].name}</strong><span>{medications[0].dose} · {medications[0].schedule}</span></div>
            <time>{medications[0].time}</time>
          </div> : <p className="empty-state">No medication reminders scheduled.</p>}
        </section>
        <section className="card appointments-card">
          <CardTitle title="Upcoming appointment" action={<button className="text-button" onClick={() => navigate('Appointments')}>View all</button>} />
          {appointmentsLoading ? <p className="data-state">Loading your appointments…</p> : appointment ? <><div className="appointment-row">
            <div className="doctor-avatar">{appointment.doctor.split(' ').slice(-1)[0][0]}</div>
            <div><strong>{appointment.doctor}</strong><span>{appointment.specialty}</span></div>
            <div className="appointment-date"><b>{appointment.date.split(' ')[0]}</b><span>{appointment.date.split(' ')[1] ?? ''}</span></div>
          </div><p className="appointment-time"><CalendarDays size={15} /> {appointment.date} · {appointment.time}</p></> : <p className="empty-state">No upcoming appointments.</p>}
        </section>
        <section className="card">
          <CardTitle title="Health goals" action={<button className="text-button" onClick={() => navigate('Goals')}>Manage</button>} />
          {goalsLoading ? <p className="data-state">Loading your health goals…</p> : goals.length ? goals.slice(0, 2).map(goal => <GoalProgress key={goal.title} title={goal.title} value={goal.progress} note={'note' in goal && typeof goal.note === 'string' ? goal.note : `Target ${goal.target}`} />) : <p className="empty-state">No health goals created yet.</p>}
        </section>
      </div>
      <section className="quick-actions">
        {[
          { label: 'Log vitals', Icon: HeartPulse, target: 'Vitals' as Page },
          { label: 'Record symptom', Icon: ClipboardPlus, target: 'Symptoms' as Page },
          { label: 'Add medication', Icon: Pill, target: 'Medications' as Page },
          { label: 'Ask Afya AI', Icon: MessageCircle, target: 'Assistant' as Page },
        ].map(({ label, Icon, target }) => (
          <button key={label} onClick={() => navigate(target)}><span><Icon size={20} /></span><strong>{label}</strong><ChevronRight size={16} /></button>
        ))}
      </section>
    </>
  )
}

function StatCard({ icon, tone, label, value, unit, detail }: { icon: React.ReactNode; tone: string; label: string; value: string; unit: string; detail: string }) {
  return <article className="stat-card"><div className={`stat-icon ${tone}`}>{icon}</div><div><span>{label}</span><strong>{value} <small>{unit}</small></strong><em>{detail}</em></div></article>
}
function CardTitle({ title, action }: { title: string; action?: React.ReactNode }) { return <div className="card-title"><h2>{title}</h2>{action}</div> }
function GoalProgress({ title, value, note }: { title: string; value: number; note: string }) {
  return <div className="goal-progress"><div><strong>{title}</strong><b>{value}%</b></div><div className="progress"><i style={{ width: `${value}%` }} /></div><span>{note}</span></div>
}
function DataState({ loading, error }: { loading: boolean; error: string | null }) {
  return <>{loading && <p className="data-state" role="status">Loading your private health data…</p>}{error && <p className="form-error" role="alert">{error}</p>}</>
}

function Medications() {
  const { items, addItem, loading, error } = usePatientCollection('medication', 'afya-meds', [
    { name: 'Amoxicillin', dose: '500 mg', schedule: 'Three times daily', time: '8:00 AM · 2:00 PM · 8:00 PM', status: 'Active' },
    { name: 'Vitamin D3', dose: '1000 IU', schedule: 'Once daily', time: '9:00 AM', status: 'Active' },
  ])
  const [open, setOpen] = useState(false)
  const add = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    if (await addItem({ name: String(data.get('name')), dose: String(data.get('dose')), schedule: String(data.get('schedule')), time: 'Not set', status: 'Active' })) setOpen(false)
  }
  return <>
    <PageHeader eyebrow="Care plan" title="Medications" action={<button className="primary-button" onClick={() => setOpen(true)}><ClipboardPlus size={17} /> Add medication</button>} />
    <DataState loading={loading} error={error} />
    <div className="content-grid">
      <section className="card"><CardTitle title="Today's schedule" />{!loading && items.length === 0 && <p className="empty-state">No medications recorded yet.</p>}<div className="med-list">{items.map((med, i) => <div className="med-row" key={med.name+i}><div className="med-icon"><Pill size={20} /></div><div><strong>{med.name}</strong><span>{med.dose} · {med.schedule}</span></div><time>{med.time}</time><b className="status-pill">{med.status}</b></div>)}</div></section>
      <section className="card adherence"><CardTitle title="Adherence" /><div className="adherence-ring"><div><strong>92%</strong><span>this month</span></div></div><p>23 of 25 doses taken</p></section>
    </div>
    {open && <Modal title="Add medication" onClose={() => setOpen(false)}><form className="form-grid" onSubmit={add}><label>Medication name<input name="name" required /></label><label>Dosage<input name="dose" required /></label><label>Frequency<select name="schedule"><option>Once daily</option><option>Twice daily</option><option>Three times daily</option></select></label><button className="primary-button">Save medication</button></form></Modal>}
  </>
}

function Vitals() {
  const [open, setOpen] = useState(false)
  const { items: data, addItem, loading, error } = usePatientCollection<{ day: string; systolic: number; diastolic: number; heart: number; oxygen: number; temperature: number; recorded_at?: string }>('vital', 'afya-vitals', vitalData)
  const latest = isSupabaseConfigured ? data[0] : data[data.length - 1]
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const fd = new FormData(event.currentTarget)
    if (await addItem({ day: new Date().toLocaleDateString(), recorded_at: new Date().toISOString(), systolic: Number(fd.get('systolic')), diastolic: Number(fd.get('diastolic')), heart: Number(fd.get('heart')), oxygen: Number(fd.get('oxygen')), temperature: Number(fd.get('temperature')) })) setOpen(false)
  }
  return <>
    <PageHeader eyebrow="Monitoring" title="Vital signs" action={<button className="primary-button" onClick={() => setOpen(true)}><ClipboardPlus size={17} /> Add reading</button>} />
    <DataState loading={loading} error={error} />
    <div className="filter-row"><div className="segment"><button className="active">Daily</button><button>Weekly</button><button>Monthly</button></div><select><option>All measurements</option><option>Blood pressure</option></select></div>
    <div className="stats-grid"><StatCard icon={<HeartPulse />} tone="coral" label="Blood pressure" value={latest ? `${latest.systolic}/${latest.diastolic}` : '—'} unit="mmHg" detail={latest ? 'Latest reading' : 'No reading'} /><StatCard icon={<Zap />} tone="blue" label="Heart rate" value={latest ? String(latest.heart) : '—'} unit="bpm" detail={latest ? 'Latest reading' : 'No reading'} /><StatCard icon={<Thermometer />} tone="amber" label="Temperature" value={latest?.temperature ? String(latest.temperature) : '—'} unit="°C" detail={latest?.temperature ? 'Latest reading' : 'No reading'} /><StatCard icon={<Activity />} tone="teal" label="SpO2" value={latest ? String(latest.oxygen) : '—'} unit="%" detail={latest ? 'Latest reading' : 'No reading'} /></div>
    {!loading && data.length === 0 && <p className="empty-state">No readings yet. Record one to see your personal trend.</p>}
    {data.length > 0 && <section className="card chart-card"><CardTitle title="Blood pressure trend" /><ResponsiveContainer width="100%" height={300}><LineChart data={isSupabaseConfigured ? [...data].reverse() : data}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#edf1f2"/><XAxis dataKey="day" axisLine={false} tickLine={false}/><YAxis domain={[60, 140]} axisLine={false} tickLine={false}/><Tooltip/><Line type="monotone" dataKey="systolic" stroke="#ef6a67" strokeWidth={3} dot={{ r: 4 }}/><Line type="monotone" dataKey="diastolic" stroke="#0ea5a0" strokeWidth={3} dot={{ r: 4 }}/></LineChart></ResponsiveContainer></section>}
    {open && <Modal title="Record vital signs" onClose={() => setOpen(false)}><form className="form-grid" onSubmit={submit}><label>Systolic BP (mmHg)<input name="systolic" type="number" min="60" max="250" required /></label><label>Diastolic BP (mmHg)<input name="diastolic" type="number" min="40" max="150" required /></label><label>Heart rate (bpm)<input name="heart" type="number" min="30" max="220" required /></label><label>Oxygen saturation (%)<input name="oxygen" type="number" min="50" max="100" required /></label><label>Temperature (°C)<input name="temperature" type="number" min="30" max="45" step="0.1" required /></label><button className="primary-button">Save reading</button></form></Modal>}
  </>
}

function Symptoms() {
  const { items, addItem, loading, error } = usePatientCollection<{ name: string; severity: string; date: string; trigger: string; notes?: string; recorded_at?: string }>('symptom', 'afya-symptoms', [{ name: 'Mild headache', severity: '3 / 10', date: 'Today, 8:45 AM', trigger: 'Low hydration' }])
  const [open, setOpen] = useState(false)
  const frequency = Object.entries(items.reduce<Record<string, number>>((totals, item) => {
    totals[item.name] = (totals[item.name] ?? 0) + 1
    return totals
  }, {})).map(([name, value]) => ({ name, value }))
  const add = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); const fd = new FormData(event.currentTarget)
    if (await addItem({ name: String(fd.get('name')), severity: `${fd.get('severity')} / 10`, date: 'Just now', recorded_at: new Date().toISOString(), trigger: String(fd.get('trigger') || 'Not recorded'), notes: String(fd.get('notes') || '') })) setOpen(false)
  }
  return <>
    <PageHeader eyebrow="Health journal" title="Symptoms" action={<button className="primary-button" onClick={() => setOpen(true)}><ClipboardPlus size={17} /> Log symptom</button>} />
    <DataState loading={loading} error={error} />
    <div className="symptom-layout"><section className="card"><CardTitle title="Recent entries" />{!loading&&items.length===0&&<p className="empty-state">No symptoms recorded yet.</p>}<div className="timeline">{items.map((item, i) => <div className="timeline-row" key={i}><span className="timeline-dot"/><div><strong>{item.name}</strong><p>Severity {item.severity} · Trigger: {item.trigger}</p></div><time>{item.date}</time></div>)}</div></section><section className="card"><CardTitle title="Symptom frequency" />{frequency.length===0?<p className="empty-state">No symptom trends to display yet.</p>:<ResponsiveContainer width="100%" height={220}><BarChart data={frequency}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="name" axisLine={false}/><YAxis hide/><Tooltip/><Bar dataKey="value" fill="#0ea5a0" radius={[6,6,0,0]}/></BarChart></ResponsiveContainer>}</section></div>
    {open && <Modal title="Log a symptom" onClose={() => setOpen(false)}><form className="form-grid" onSubmit={add}><label>Symptom<input name="name" required /></label><label>Severity (1–10)<input name="severity" type="number" min="1" max="10" required /></label><label>Possible trigger<input name="trigger" /></label><label>Observations<textarea name="notes" /></label><button className="primary-button">Save symptom</button></form></Modal>}
  </>
}

function Records() {
  type MedicalDocument = { id?: string; type: string; title: string; date: string; doctor: string; path?: string }
  const [query, setQuery] = useState('')
  const [records, setRecords] = useState<MedicalDocument[]>(() => isSupabaseConfigured ? [] : [
    { type:'Laboratory', title:'Complete Blood Count', date:'12 Dec 2026', doctor:'Dr. A. Njeri' },
    { type:'Prescription', title:'Respiratory infection treatment', date:'08 Dec 2026', doctor:'Dr. D. Omondi' },
    { type:'Consultation', title:'Cardiology follow-up', date:'29 Nov 2026', doctor:'Dr. D. Omondi' },
  ])
  const [loading, setLoading] = useState(isSupabaseConfigured)
  const [error, setError] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const client = supabase
    if (!client) return
    let active = true
    const loadDocuments = async () => {
      try {
        const { data, error: queryError } = await client
          .from('medical_documents')
          .select('id, title, mime_type, object_path, created_at')
          .order('created_at', { ascending: false })
        if (!active) return
        if (queryError) setError(`Could not load your medical documents: ${queryError.message}`)
        else setRecords((data ?? []).map(row => ({
          id: row.id,
          title: row.title,
          type: row.mime_type,
          path: row.object_path,
          date: new Date(row.created_at).toLocaleDateString(),
          doctor: 'Private document',
        })))
      } catch (queryError) {
        if (active) setError(`Could not load your medical documents: ${queryError instanceof Error ? queryError.message : 'the server could not be reached'}`)
      } finally {
        if (active) setLoading(false)
      }
    }
    void loadDocuments()
    return () => { active = false }
  }, [])

  const upload = async (file?: File) => {
    if (!file) return
    setError(null)
    if (!supabase) {
      setError('Secure document uploads require Supabase configuration.')
      return
    }
    const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png']
    if (!allowedTypes.includes(file.type) || file.size > 10 * 1024 * 1024) {
      setError('Choose a PDF, JPG, or PNG file smaller than 10 MB.')
      return
    }
    let userId: string
    try {
      const { data, error: userError } = await supabase.auth.getUser()
      if (userError || !data.user) {
        setError(`Could not verify your account: ${userError?.message ?? 'sign in again to continue'}`)
        return
      }
      userId = data.user.id
    } catch (userError) {
      setError(`Could not verify your account: ${userError instanceof Error ? userError.message : 'the server could not be reached'}`)
      return
    }
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
    const objectPath = `${userId}/${crypto.randomUUID()}-${safeName}`
    let uploadError: Error | null = null
    try {
      const { error } = await supabase.storage.from('medical-records').upload(objectPath, file, {
        contentType: file.type,
        upsert: false,
      })
      uploadError = error
    } catch (requestError) {
      setError(`Could not upload your document: ${requestError instanceof Error ? requestError.message : 'the server could not be reached'}`)
      return
    }
    if (uploadError) {
      setError(`Could not upload your document: ${uploadError.message}`)
      return
    }
    let data: { id: string; title: string; mime_type: string; object_path: string; created_at: string } | null = null
    let insertError: Error | null = null
    try {
      const result = await supabase.from('medical_documents').insert({
        object_path: objectPath,
        title: file.name,
        mime_type: file.type,
        file_size_bytes: file.size,
      }).select('id, title, mime_type, object_path, created_at').single()
      data = result.data
      insertError = result.error
    } catch (requestError) {
      let cleanupMessage = ''
      try {
        const { error: cleanupError } = await supabase.storage.from('medical-records').remove([objectPath])
        if (cleanupError) cleanupMessage = ` Cleanup also failed: ${cleanupError.message}`
      } catch (cleanupError) {
        cleanupMessage = ` Cleanup also failed: ${cleanupError instanceof Error ? cleanupError.message : 'unknown storage error'}`
      }
      setError(`Could not save document details: ${requestError instanceof Error ? requestError.message : 'the server could not be reached'}.${cleanupMessage}`)
      return
    }
    if (insertError) {
      const { error: cleanupError } = await supabase.storage.from('medical-records').remove([objectPath])
      setError(`Could not save document details: ${insertError.message}${cleanupError ? ` Cleanup also failed: ${cleanupError.message}` : ''}`)
      return
    }
    if (!data) {
      setError('Could not save document details: the server returned no document record.')
      return
    }
    setRecords(current => [{
      id: data.id,
      title: data.title,
      type: data.mime_type,
      path: data.object_path,
      date: new Date(data.created_at).toLocaleDateString(),
      doctor: 'Private document',
    }, ...current])
  }

  const openDocument = async (record: MedicalDocument) => {
    const client = supabase
    if (!client || !record.path) {
      setError(`“${record.title}” is sample data and has no downloadable file.`)
      return
    }
    try {
      const { data, error: urlError } = await client.storage.from('medical-records').createSignedUrl(record.path, 60)
      if (urlError) setError(`Could not open this private document: ${urlError.message}`)
      else window.open(data.signedUrl, '_blank', 'noopener,noreferrer')
    } catch (requestError) {
      setError(`Could not open this private document: ${requestError instanceof Error ? requestError.message : 'the server could not be reached'}`)
    }
  }
  const visibleRecords = records.filter(r => `${r.title} ${r.type}`.toLowerCase().includes(query.toLowerCase()))
  return <>
    <PageHeader eyebrow="Health vault" title="Medical records" action={<button className="primary-button" onClick={() => fileInput.current?.click()}><Upload size={17} /> Upload document</button>} />
    <input ref={fileInput} type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" hidden onChange={event => { void upload(event.currentTarget.files?.[0]); event.currentTarget.value = '' }} />
    {loading && <DataState loading error={null} />}{error && <DataState loading={false} error={error} />}
    <div className="record-toolbar"><div className="search wide"><Search size={18}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search records" /></div><select><option>All types</option><option>Laboratory</option><option>Prescriptions</option></select></div>
    {!loading && visibleRecords.length === 0 && <p className="empty-state">No medical documents found.</p>}
    <section className="record-list">{visibleRecords.map((r,i)=><article className="record-row" key={r.id ?? i}><div className="record-icon"><FileText size={21}/></div><div><span>{r.type}</span><strong>{r.title}</strong><p>{r.date} · {r.doctor}</p></div><button className="icon-button" aria-label={`Download ${r.title}`} onClick={() => { void openDocument(r) }}><Download size={18}/></button></article>)}</section>
  </>
}

function Goals() {
  const { items, addItem, loading, error } = usePatientCollection('goal', 'afya-goals', [{title:'Walk 8,000 steps',progress:72,target:'31 Dec 2026'},{title:'Drink 2 litres daily',progress:60,target:'31 Dec 2026'}])
  const [open,setOpen]=useState(false)
  const add=async(event:FormEvent<HTMLFormElement>)=>{event.preventDefault();const fd=new FormData(event.currentTarget);if(await addItem({title:String(fd.get('title')),progress:Number(fd.get('progress')),target:String(fd.get('target'))}))setOpen(false)}
  return <>
    <PageHeader eyebrow="Personal targets" title="Health goals" action={<button className="primary-button" onClick={()=>setOpen(true)}><Target size={17}/> Create goal</button>}/>
    <DataState loading={loading} error={error} />
    <div className="goal-grid">{items.map((g,i)=><article className="card goal-card" key={i}><div className="goal-ring" style={{'--progress':`${g.progress}%`} as React.CSSProperties}><b>{g.progress}%</b></div><div><span>Health goal</span><h2>{g.title}</h2><p>Target: {g.target}</p></div></article>)}</div>
    {open&&<Modal title="Create health goal" onClose={()=>setOpen(false)}><form className="form-grid" onSubmit={add}><label>Goal name<input name="title" required/></label><label>Progress (%)<input name="progress" type="number" min="0" max="100" defaultValue="0" required/></label><label>Target date<input name="target" type="date" required/></label><button className="primary-button">Save goal</button></form></Modal>}
  </>
}

function Assistant() {
  const [messages,setMessages]=useState([{role:'assistant',text:'Hello! I’m Afya AI. I can help explain terms, organize symptoms, and prepare questions for your clinician. I cannot diagnose or prescribe. How can I help?' }])
  const [input,setInput]=useState('')
  const [consent,setConsent]=useState(false)
  const [sending,setSending]=useState(false)
  const [error,setError]=useState<string|null>(null)
  const send=async(event:FormEvent)=>{
    event.preventDefault()
    const prompt=input.trim()
    if(!prompt||sending)return
    if(supabase){
      if(!consent){setError('Please consent before sharing health data with the configured AI provider.');return}
      setSending(true);setError(null)
      try {
        const {data,error:invokeError}=await supabase.functions.invoke('health-assistant',{body:{action:'health_summary',prompt,consent:true}})
        if(invokeError){setError(`Afya AI could not answer: ${invokeError.message}`);return}
        if(!data||typeof data.answer!=='string'){setError('Afya AI returned an invalid response.');return}
        setMessages(m=>[...m,{role:'user',text:prompt},{role:'assistant',text:data.answer}]);setInput('')
      } catch (requestError) {
        setError(`Afya AI could not answer: ${requestError instanceof Error ? requestError.message : 'the server could not be reached'}`)
      } finally {
        setSending(false)
      }
      return
    }
    const q=prompt.toLowerCase()
    const answer=q.includes('blood pressure')?'Blood pressure compares the force of blood against artery walls. A reading of 118/76 mmHg is generally within the usual adult range. Persistent unusual readings should be discussed with a clinician.':q.includes('symptom')?'Summarize what you feel, when it started, its severity, duration, and possible triggers. You can record these in the Symptoms section.':q.includes('vitamin')?'Do not change supplements or medicines based only on an AI summary. Your prescription and clinician’s advice provide the safest context.':'I can help organize the information, but not diagnose or prescribe. You can add your measurements and symptoms to this dashboard, then use that summary for your next consultation.'
    setMessages(m=>[...m,{role:'user',text:prompt},{role:'assistant',text:answer}]);setInput('')
  }
  return <><PageHeader eyebrow="Digital health companion" title="Afya AI Assistant"/>{error&&<p className="form-error" role="alert">{error}</p>}<div className="assistant-layout"><section className="chat-card"><div className="chat-messages">{messages.map((m,i)=><div className={`message ${m.role}`} key={i}><div className="message-avatar">{m.role==='assistant'?<HeartPulse size={18}/>:<User size={18}/>}</div><p>{m.text}</p></div>)}</div>{supabase&&<label className="ai-consent"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/> I consent to send my question and recent health records to the configured AI provider for an informational summary.</label>}<form className="chat-input" onSubmit={send}><input value={input} onChange={e=>setInput(e.target.value)} placeholder="Ask about a term or prepare for a visit…"/><button aria-label="Send message" disabled={sending||(Boolean(supabase)&&!consent)}><ArrowRight size={18}/></button></form></section><aside className="card ai-tips"><h2>Suggested questions</h2>{['Explain my latest blood pressure','Summarize my recent symptoms','Prepare questions for my doctor'].map(q=><button key={q} onClick={()=>setInput(q)}>{q}<ChevronRight size={15}/></button>)}</aside></div></>
}

function Facilities() {
  const facilities=[
    {name:'Afya Heart Centre',category:'Cardiology · Hospital',distance:'1.8 km',address:'Ngong Road, Nairobi',phone:'+254 700 123 456'},
    {name:'Nairobi Medical Clinic',category:'General practice',distance:'3.2 km',address:'Westlands Road, Nairobi',phone:'+254 700 987 654'},
  ]
  return <><PageHeader eyebrow="Nearby care" title="Find healthcare"/><div className="facility-layout"><section className="facility-list">{facilities.map(f=><article className="card facility-card" key={f.name}><div className="facility-icon"><Hospital size={24}/></div><div><strong>{f.name}</strong><span>{f.category}</span><p>{f.address}</p><small>{f.distance} away · Open 24 hours</small></div><div className="facility-actions"><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(f.address)}`} target="_blank" rel="noreferrer">Directions</a><a href={`tel:${f.phone.replace(/\s/g,'')}`}>Call</a></div></article>)}</section><section className="card map-card"><div className="map-pattern"><span className="map-pin main"><Hospital size={20}/></span><span className="map-pin p1"/><span className="map-pin p2"/><span className="map-pin p3"/></div></section></div></>
}

function BMI() {
  const [height,setHeight]=useState('170');const [weight,setWeight]=useState('70')
  const bmi=useMemo(()=>{const h=Number(height)/100;return h>0?Number((Number(weight)/(h*h)).toFixed(1)):0},[height,weight])
  const category=bmi===0?'Enter measurements':bmi<18.5?'Underweight':bmi<25?'Healthy weight':bmi<30?'Overweight':'Obesity range'
  return <><PageHeader eyebrow="Health calculation" title="BMI calculator"/><div className="bmi-layout"><section className="card bmi-form"><h2>Enter your measurements</h2><label>Height (cm)<input type="number" value={height} onChange={e=>setHeight(e.target.value)} min="50" max="250"/></label><label>Weight (kg)<input type="number" value={weight} onChange={e=>setWeight(e.target.value)} min="10" max="300"/></label><div className="form-note"><AlertCircle size={16}/> BMI is not a diagnosis and has limitations. For minors, use age- and sex-specific growth assessment.</div></section><section className="card bmi-result"><span>Your BMI</span><strong>{bmi||'—'}</strong><em>{category}</em><div className="bmi-scale"><i style={{left:`${Math.min(90,Math.max(5,(bmi-15)*3.5))}%`}}/></div><p>Adult interpretation: BMI does not distinguish muscle mass from body fat and should be reviewed with a qualified professional.</p></section></div></>
}

function Appointments() {
  const [open,setOpen]=useState(false)
  const { items: appointments, addItem, loading, error } = usePatientCollection<{ doctor:string; specialty:string; date:string; time:string; scheduled_at?:string }>('appointment', 'afya-appts', [{doctor:'Dr. Daniel Omondi',specialty:'Cardiology',date:'20 Dec 2026',time:'10:30 AM'}])
  const add=async(event:FormEvent<HTMLFormElement>)=>{event.preventDefault();const fd=new FormData(event.currentTarget);const date=String(fd.get('date'));const time=String(fd.get('time'));if(await addItem({doctor:String(fd.get('doctor')),specialty:String(fd.get('specialty')),date,time,scheduled_at:new Date(`${date}T${time}`).toISOString()}))setOpen(false)}
  return <><PageHeader eyebrow="Care schedule" title="Appointments" action={<button className="primary-button" onClick={()=>setOpen(true)}><CalendarDays size={17}/> Schedule appointment</button>}/><DataState loading={loading} error={error}/>{!loading&&appointments.length===0&&<p className="empty-state">No appointments scheduled.</p>}<div className="appointment-list">{appointments.map((a,i)=><article className="card appointment-full" key={i}><div className="doctor-avatar">{a.doctor.split(' ').slice(-1)[0][0]}{i}</div><div><span>{a.specialty}</span><strong>{a.doctor}</strong><p>{a.date} · {a.time}</p></div><button className="outline-button">View details</button></article>)}</div>{open&&<Modal title="Schedule appointment" onClose={()=>setOpen(false)}><form className="form-grid" onSubmit={add}><label>Doctor name<input name="doctor" required/></label><label>Specialty<input name="specialty" required/></label><label>Date<input name="date" type="date" required/></label><label>Time<input name="time" type="time" required/></label><button className="primary-button">Save appointment</button></form></Modal>}</>
}

function Analytics() {
  const { items: vitals, loading: vitalsLoading, error: vitalsError } = usePatientCollection('vital', 'afya-vitals', vitalData)
  const { items: medications } = usePatientCollection('medication', 'afya-meds', [
    { name: 'Amoxicillin', dose: '500 mg', schedule: 'Three times daily', time: '8:00 AM · 2:00 PM · 8:00 PM', status: 'Active' },
    { name: 'Vitamin D3', dose: '1000 IU', schedule: 'Once daily', time: '9:00 AM', status: 'Active' },
  ])
  const { items: symptoms, loading: symptomsLoading, error: symptomsError } = usePatientCollection<{ name: string; severity: string; date: string; trigger: string; notes?: string }>('symptom', 'afya-symptoms', [{ name: 'Mild headache', severity: '3 / 10', date: 'Today, 8:45 AM', trigger: 'Low hydration' }])
  const { items: appointments, error: appointmentsError } = usePatientCollection('appointment', 'afya-appts', [{doctor:'Dr. Daniel Omondi',specialty:'Cardiology',date:'20 Dec 2026',time:'10:30 AM'}])
  const { items: goals, error: goalsError } = usePatientCollection('goal', 'afya-goals', [{title:'Walk 8,000 steps',progress:72,target:'31 Dec 2026'},{title:'Drink 2 litres daily',progress:60,target:'31 Dec 2026'}])
  const [reportError, setReportError] = useState<string | null>(null)
  const downloadReport = async () => {
    setReportError(null)
    if (!supabase) {
      window.print()
      return
    }
    try {
      const { data, error: reportRequestError } = await supabase.functions.invoke('health-assistant', { body: { action: 'generate_report' } })
      if (reportRequestError) {
        setReportError(`Could not generate your report: ${reportRequestError.message}`)
        return
      }
      if (!data?.report) {
        setReportError('The report service returned an invalid response.')
        return
      }
      const url = URL.createObjectURL(new Blob([JSON.stringify(data.report, null, 2)], { type: 'application/json' }))
      const link = document.createElement('a')
      link.href = url
      link.download = 'afya-care-health-report.json'
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (requestError) {
      setReportError(`Could not generate your report: ${requestError instanceof Error ? requestError.message : 'the server could not be reached'}`)
    }
  }
  const symptomsByName = symptoms.reduce<Record<string, number>>((totals, symptom) => {
    totals[symptom.name] = (totals[symptom.name] ?? 0) + 1
    return totals
  }, {})
  const symptomChartData = Object.entries(symptomsByName).map(([name, v]) => ({ name, v }))
  const completedGoals = goals.filter(goal => goal.progress >= 100).length
  const trendData = isSupabaseConfigured ? [...vitals].reverse() : vitals
  return <>
    <PageHeader eyebrow="Insights" title="Health analytics" action={<button className="outline-button" onClick={() => { void downloadReport() }}><Download size={17}/> Download report</button>}/>
    {[vitalsError, symptomsError, appointmentsError, goalsError].filter(Boolean).map((message, index) => <p className="form-error" role="alert" key={index}>{message}</p>)}
    {reportError && <p className="form-error" role="alert">{reportError}</p>}
    <div className="stats-grid">
      <StatCard icon={<Activity />} tone="teal" label="Measurements" value={String(vitals.length)} unit="total" detail="Recorded readings"/>
      <StatCard icon={<Pill />} tone="blue" label="Medication adherence" value={isSupabaseConfigured ? '—' : '92'} unit={isSupabaseConfigured ? '' : '%'} detail={isSupabaseConfigured ? 'Dose tracking not enabled' : 'Demo sample'}/>
      <StatCard icon={<Stethoscope />} tone="coral" label="Consultations" value={String(appointments.length)} unit="scheduled" detail="Appointment records"/>
      <StatCard icon={<Target />} tone="amber" label="Goals completed" value={String(completedGoals)} unit={`of ${goals.length}`} detail={goals.length ? `${Math.round(completedGoals / goals.length * 100)}% complete` : 'No goals yet'}/>
    </div>
    <div className="dashboard-grid">
      <section className="card chart-card"><CardTitle title="Heart-rate measurements"/>{vitalsLoading ? <DataState loading error={null}/> : trendData.length === 0 ? <p className="empty-state">No readings recorded yet.</p> : <ResponsiveContainer width="100%" height={240}><AreaChart data={trendData}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="day" axisLine={false}/><YAxis axisLine={false}/><Tooltip/><Area type="monotone" dataKey="heart" stroke="#4c86df" fill="#4c86df" fillOpacity={.12}/></AreaChart></ResponsiveContainer>}</section>
      <section className="card"><CardTitle title="Symptom frequency"/>{symptomsLoading ? <DataState loading error={null}/> : symptomChartData.length === 0 ? <p className="empty-state">No symptoms recorded yet.</p> : <ResponsiveContainer width="100%" height={240}><BarChart data={symptomChartData}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="name" axisLine={false}/><YAxis hide/><Tooltip/><Bar dataKey="v" fill="#0ea5a0" radius={[6,6,0,0]}/></BarChart></ResponsiveContainer>}</section>
    </div>
    <p className="data-state">{medications.length} active medication{medications.length === 1 ? '' : 's'} recorded. Adherence analytics will appear when dose tracking is available.</p>
  </>
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return <div className="modal-backdrop" role="dialog" aria-modal="true"><div className="modal"><div className="modal-header"><h2>{title}</h2><button className="icon-button" onClick={onClose}><X size={18}/></button></div>{children}</div></div>
}

export default App
