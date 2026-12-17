import { useMemo, useState } from 'react'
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
  { day: 'Mon', systolic: 118, diastolic: 76, heart: 72, oxygen: 98 },
  { day: 'Tue', systolic: 122, diastolic: 79, heart: 75, oxygen: 98 },
  { day: 'Wed', systolic: 120, diastolic: 78, heart: 74, oxygen: 97 },
  { day: 'Thu', systolic: 116, diastolic: 75, heart: 71, oxygen: 99 },
  { day: 'Fri', systolic: 119, diastolic: 77, heart: 73, oxygen: 98 },
  { day: 'Sat', systolic: 121, diastolic: 80, heart: 76, oxygen: 98 },
  { day: 'Sun', systolic: 118, diastolic: 76, heart: 72, oxygen: 99 },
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
  const [authed, setAuthed] = useState(() => localStorage.getItem('afya-session') === 'yes')
  const [page, setPage] = useState<Page>('Dashboard')
  const [menuOpen, setMenuOpen] = useState(false)
  const [profile] = useState(() => readStore('afya-profile', { name: 'Alex Mwangi', age: 34, email: 'alex@example.com' }))

  if (!authed) return <Login onLogin={() => setAuthed(true)} />

  const navigate = (next: Page) => {
    setPage(next)
    setMenuOpen(false)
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
          <button className="logout" onClick={() => { localStorage.removeItem('afya-session'); setAuthed(false) }}>Sign out</button>
        </div>
      </aside>
      {menuOpen && <button className="backdrop" aria-label="Close menu" onClick={() => setMenuOpen(false)} />}

      <main>
        <header className="topbar">
          <button className="icon-button menu-button" onClick={() => setMenuOpen(true)} aria-label="Open menu"><Menu size={22} /></button>
          <div className="search"><Search size={18} /><input aria-label="Search" placeholder="Search your health data" /></div>
          <button className="icon-button" aria-label="Notifications"><Bell size={19} /><i /></button>
          <div className="top-avatar">{profile.name[0]}</div>
        </header>
        <div className="content">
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

function Login({ onLogin }: { onLogin: () => void }) {
  const [email, setEmail] = useState('alex@example.com')
  const [password, setPassword] = useState('demo1234')
  const [busy, setBusy] = useState(false)
  const submit = (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    window.setTimeout(() => {
      localStorage.setItem('afya-session', 'yes')
      onLogin()
    }, 500)
  }
  return (
    <div className="login-page">
      <div className="login-brand"><div className="brand-mark"><HeartPulse size={26} /></div><strong>Afya</strong><span>Care</span></div>
      <form className="login-card" onSubmit={submit}>
        <div className="login-icon"><ShieldCheck size={30} /></div>
        <h1>Welcome back</h1>
        <p>Sign in to access your health dashboard</p>
        <label>Email address<input type="email" value={email} onChange={e => setEmail(e.target.value)} required /></label>
        <label>Password<input type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength={6} /></label>
        <button className="primary-button" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'} <ArrowRight size={17} /></button>
        <div className="demo-note"><ShieldCheck size={16} /> Demo account — use any valid email</div>
      </form>
    </div>
  )
}

function PageHeader({ eyebrow, title, action }: { eyebrow: string; title: string; action?: React.ReactNode }) {
  return <div className="page-header"><div><span>{eyebrow}</span><h1>{title}</h1></div>{action}</div>
}

function Dashboard({ navigate, profile }: { navigate: (page: Page) => void; profile: { name: string } }) {
  return (
    <>
      <div className="welcome">
        <div><span>Monday, 17 December</span><h1>Good morning, {profile.name.split(' ')[0]} <span>👋</span></h1><p>Here is your health overview for today.</p></div>
        <button className="outline-button" onClick={() => navigate('Appointments')}><CalendarDays size={17} /> Book appointment</button>
      </div>
      <div className="stats-grid">
        <StatCard icon={<HeartPulse />} tone="coral" label="Blood pressure" value="118/76" unit="mmHg" detail="Normal" />
        <StatCard icon={<Zap />} tone="blue" label="Heart rate" value="72" unit="bpm" detail="Normal" />
        <StatCard icon={<Thermometer />} tone="amber" label="Temperature" value="36.6" unit="°C" detail="Normal" />
        <StatCard icon={<Activity />} tone="teal" label="Oxygen saturation" value="98" unit="%" detail="Excellent" />
      </div>
      <div className="dashboard-grid">
        <section className="card chart-card">
          <CardTitle title="Vital trends" action={<select aria-label="Vital trend range"><option>7 days</option><option>30 days</option></select>} />
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={vitalData}>
              <defs><linearGradient id="bp" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#0ea5a0" stopOpacity={0.25}/><stop offset="95%" stopColor="#0ea5a0" stopOpacity={0}/></linearGradient></defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#edf1f2" />
              <XAxis dataKey="day" axisLine={false} tickLine={false} />
              <YAxis axisLine={false} tickLine={false} width={32} />
              <Tooltip />
              <Area type="monotone" dataKey="systolic" stroke="#0ea5a0" strokeWidth={3} fill="url(#bp)" />
            </AreaChart>
          </ResponsiveContainer>
        </section>
        <section className="card">
          <CardTitle title="Medication reminder" action={<button className="text-button" onClick={() => navigate('Medications')}>View all</button>} />
          <div className="medication-next">
            <div className="pill-icon"><Pill size={22} /></div>
            <div><strong>Amoxicillin</strong><span>500mg · 1 capsule</span></div>
            <time>2:00 PM</time>
          </div>
          <button className="taken-button" onClick={e => { e.currentTarget.textContent = '✓ Marked as taken' }}>Mark as taken</button>
        </section>
        <section className="card appointments-card">
          <CardTitle title="Upcoming appointment" action={<button className="text-button" onClick={() => navigate('Appointments')}>View all</button>} />
          <div className="appointment-row">
            <div className="doctor-avatar">DO</div>
            <div><strong>Dr. Daniel Omondi</strong><span>Cardiology</span></div>
            <div className="appointment-date"><b>20</b><span>DEC</span></div>
          </div>
          <p className="appointment-time"><CalendarDays size={15} /> Friday, 10:30 AM · Afya Heart Centre</p>
        </section>
        <section className="card">
          <CardTitle title="Health goals" action={<button className="text-button" onClick={() => navigate('Goals')}>Manage</button>} />
          <GoalProgress title="Walk 8,000 steps" value={72} note="5,760 of 8,000 steps" />
          <GoalProgress title="Drink 2 litres of water" value={60} note="1.2 of 2 litres" />
        </section>
      </div>
      <section className="quick-actions">
        {[
          ['Log vitals', <HeartPulse size={20} />, 'Vitals'],
          ['Record symptom', <ClipboardPlus size={20} />, 'Symptoms'],
          ['Add medication', <Pill size={20} />, 'Medications'],
          ['Ask Afya AI', <MessageCircle size={20} />, 'Assistant'],
        ].map(([label, icon, target]) => (
          <button key={label as string} onClick={() => navigate(target as Page)}><span>{icon}</span><strong>{label as string}</strong><ChevronRight size={16} /></button>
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

function Medications() {
  const [items, setItems] = useState(() => readStore('afya-meds', [
    { name: 'Amoxicillin', dose: '500 mg', schedule: 'Three times daily', time: '8:00 AM · 2:00 PM · 8:00 PM', status: 'Active' },
    { name: 'Vitamin D3', dose: '1000 IU', schedule: 'Once daily', time: '9:00 AM', status: 'Active' },
  ]))
  const [open, setOpen] = useState(false)
  const add = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const next = [...items, { name: String(data.get('name')), dose: String(data.get('dose')), schedule: String(data.get('schedule')), time: 'Not set', status: 'Active' }]
    setItems(next); localStorage.setItem('afya-meds', JSON.stringify(next)); setOpen(false)
  }
  return <>
    <PageHeader eyebrow="Care plan" title="Medications" action={<button className="primary-button" onClick={() => setOpen(true)}><ClipboardPlus size={17} /> Add medication</button>} />
    <div className="content-grid">
      <section className="card"><CardTitle title="Today's schedule" /><div className="med-list">{items.map((med, i) => <div className="med-row" key={med.name+i}><div className="med-icon"><Pill size={20} /></div><div><strong>{med.name}</strong><span>{med.dose} · {med.schedule}</span></div><time>{med.time}</time><b className="status-pill">{med.status}</b></div>)}</div></section>
      <section className="card adherence"><CardTitle title="Adherence" /><div className="adherence-ring"><div><strong>92%</strong><span>this month</span></div></div><p>23 of 25 doses taken</p></section>
    </div>
    {open && <Modal title="Add medication" onClose={() => setOpen(false)}><form className="form-grid" onSubmit={add}><label>Medication name<input name="name" required /></label><label>Dosage<input name="dose" required /></label><label>Frequency<select name="schedule"><option>Once daily</option><option>Twice daily</option><option>Three times daily</option></select></label><button className="primary-button">Save medication</button></form></Modal>}
  </>
}

function Vitals() {
  const [open, setOpen] = useState(false)
  const [data, setData] = useState(() => readStore('afya-vitals', vitalData))
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const fd = new FormData(event.currentTarget)
    const next = [...data, { day: 'New', systolic: Number(fd.get('systolic')), diastolic: Number(fd.get('diastolic')), heart: Number(fd.get('heart')), oxygen: Number(fd.get('oxygen')) }]
    setData(next); localStorage.setItem('afya-vitals', JSON.stringify(next)); setOpen(false)
  }
  return <>
    <PageHeader eyebrow="Monitoring" title="Vital signs" action={<button className="primary-button" onClick={() => setOpen(true)}><ClipboardPlus size={17} /> Add reading</button>} />
    <div className="filter-row"><div className="segment"><button className="active">Daily</button><button>Weekly</button><button>Monthly</button></div><select><option>All measurements</option><option>Blood pressure</option></select></div>
    <div className="stats-grid"><StatCard icon={<HeartPulse />} tone="coral" label="Blood pressure" value="118/76" unit="mmHg" detail="Normal" /><StatCard icon={<Zap />} tone="blue" label="Heart rate" value="72" unit="bpm" detail="Normal" /><StatCard icon={<Thermometer />} tone="amber" label="Temperature" value="36.6" unit="°C" detail="Normal" /><StatCard icon={<Activity />} tone="teal" label="SpO2" value="98" unit="%" detail="Excellent" /></div>
    <section className="card chart-card"><CardTitle title="Blood pressure trend" /><ResponsiveContainer width="100%" height={300}><LineChart data={data}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#edf1f2"/><XAxis dataKey="day" axisLine={false} tickLine={false}/><YAxis domain={[60, 140]} axisLine={false} tickLine={false}/><Tooltip/><Line type="monotone" dataKey="systolic" stroke="#ef6a67" strokeWidth={3} dot={{ r: 4 }}/><Line type="monotone" dataKey="diastolic" stroke="#0ea5a0" strokeWidth={3} dot={{ r: 4 }}/></LineChart></ResponsiveContainer></section>
    {open && <Modal title="Record vital signs" onClose={() => setOpen(false)}><form className="form-grid" onSubmit={submit}><label>Systolic BP (mmHg)<input name="systolic" type="number" min="60" max="250" required /></label><label>Diastolic BP (mmHg)<input name="diastolic" type="number" min="40" max="150" required /></label><label>Heart rate (bpm)<input name="heart" type="number" min="30" max="220" required /></label><label>Oxygen saturation (%)<input name="oxygen" type="number" min="50" max="100" required /></label><button className="primary-button">Save reading</button></form></Modal>}
  </>
}

function Symptoms() {
  const [items, setItems] = useState(() => readStore('afya-symptoms', [{ name: 'Mild headache', severity: '3 / 10', date: 'Today, 8:45 AM', trigger: 'Low hydration' }]))
  const [open, setOpen] = useState(false)
  const add = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); const fd = new FormData(event.currentTarget)
    const next = [{ name: String(fd.get('name')), severity: `${fd.get('severity')} / 10`, date: 'Just now', trigger: String(fd.get('trigger') || 'Not recorded') }, ...items]
    setItems(next); localStorage.setItem('afya-symptoms', JSON.stringify(next)); setOpen(false)
  }
  return <>
    <PageHeader eyebrow="Health journal" title="Symptoms" action={<button className="primary-button" onClick={() => setOpen(true)}><ClipboardPlus size={17} /> Log symptom</button>} />
    <div className="symptom-layout"><section className="card"><CardTitle title="Recent entries" /><div className="timeline">{items.map((item, i) => <div className="timeline-row" key={i}><span className="timeline-dot"/><div><strong>{item.name}</strong><p>Severity {item.severity} · Trigger: {item.trigger}</p></div><time>{item.date}</time></div>)}</div></section><section className="card"><CardTitle title="Symptom frequency" /><ResponsiveContainer width="100%" height={220}><BarChart data={[{name:'Headache',v:3},{name:'Fatigue',v:2},{name:'Nausea',v:1}]}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="name" axisLine={false}/><YAxis hide/><Tooltip/><Bar dataKey="v" fill="#0ea5a0" radius={[6,6,0,0]}/></BarChart></ResponsiveContainer></section></div>
    {open && <Modal title="Log a symptom" onClose={() => setOpen(false)}><form className="form-grid" onSubmit={add}><label>Symptom<input name="name" required /></label><label>Severity (1–10)<input name="severity" type="number" min="1" max="10" required /></label><label>Possible trigger<input name="trigger" /></label><label>Observations<textarea name="notes" /></label><button className="primary-button">Save symptom</button></form></Modal>}
  </>
}

function Records() {
  const [query, setQuery] = useState('')
  const records = [
    { type:'Laboratory', title:'Complete Blood Count', date:'12 Dec 2026', doctor:'Dr. A. Njeri' },
    { type:'Prescription', title:'Respiratory infection treatment', date:'08 Dec 2026', doctor:'Dr. D. Omondi' },
    { type:'Consultation', title:'Cardiology follow-up', date:'29 Nov 2026', doctor:'Dr. D. Omondi' },
  ].filter(r => `${r.title} ${r.type}`.toLowerCase().includes(query.toLowerCase()))
  return <>
    <PageHeader eyebrow="Health vault" title="Medical records" action={<button className="primary-button" onClick={() => alert('Secure upload is ready for file selection.')}><Upload size={17} /> Upload document</button>} />
    <div className="record-toolbar"><div className="search wide"><Search size={18}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search records" /></div><select><option>All types</option><option>Laboratory</option><option>Prescriptions</option></select></div>
    <section className="record-list">{records.map((r,i)=><article className="record-row" key={i}><div className="record-icon"><FileText size={21}/></div><div><span>{r.type}</span><strong>{r.title}</strong><p>{r.date} · {r.doctor}</p></div><button className="icon-button" aria-label={`Download ${r.title}`} onClick={() => alert(`Downloading ${r.title}…`)}><Download size={18}/></button></article>)}</section>
  </>
}

function Goals() {
  const [items,setItems] = useState(() => readStore('afya-goals',[{title:'Walk 8,000 steps',progress:72,target:'31 Dec 2026'},{title:'Drink 2 litres daily',progress:60,target:'31 Dec 2026'}]))
  const [open,setOpen]=useState(false)
  const add=(event:FormEvent<HTMLFormElement>)=>{event.preventDefault();const fd=new FormData(event.currentTarget);const next=[...items,{title:String(fd.get('title')),progress:Number(fd.get('progress')),target:String(fd.get('target'))}];setItems(next);localStorage.setItem('afya-goals',JSON.stringify(next));setOpen(false)}
  return <>
    <PageHeader eyebrow="Personal targets" title="Health goals" action={<button className="primary-button" onClick={()=>setOpen(true)}><Target size={17}/> Create goal</button>}/>
    <div className="goal-grid">{items.map((g,i)=><article className="card goal-card" key={i}><div className="goal-ring" style={{'--progress':`${g.progress}%`} as React.CSSProperties}><b>{g.progress}%</b></div><div><span>Health goal</span><h2>{g.title}</h2><p>Target: {g.target}</p></div></article>)}</div>
    {open&&<Modal title="Create health goal" onClose={()=>setOpen(false)}><form className="form-grid" onSubmit={add}><label>Goal name<input name="title" required/></label><label>Progress (%)<input name="progress" type="number" min="0" max="100" defaultValue="0" required/></label><label>Target date<input name="target" type="date" required/></label><button className="primary-button">Save goal</button></form></Modal>}
  </>
}

function Assistant() {
  const [messages,setMessages]=useState([{role:'assistant',text:'Hello! I’m Afya AI. I can help explain terms, organize symptoms, and prepare questions for your clinician. I cannot diagnose or prescribe. How can I help?' }])
  const [input,setInput]=useState('')
  const send=(event:FormEvent)=>{event.preventDefault();if(!input.trim())return;const q=input.toLowerCase();const answer=q.includes('blood pressure')?'Blood pressure compares the force of blood against artery walls. A reading of 118/76 mmHg is generally within the usual adult range. Persistent unusual readings should be discussed with a clinician.':q.includes('symptom')?'Summarize what you feel, when it started, its severity, duration, and possible triggers. You can record these in the Symptoms section.':q.includes('vitamin')?'Do not change supplements or medicines based only on an AI summary. Your prescription and clinician’s advice provide the safest context.':'I can help organize the information, but not diagnose or prescribe. You can add your measurements and symptoms to this dashboard, then use that summary for your next consultation.';setMessages(m=>[...m,{role:'user',text:input},{role:'assistant',text:answer}]);setInput('')}
  return <><PageHeader eyebrow="Digital health companion" title="Afya AI Assistant"/><div className="assistant-layout"><section className="chat-card"><div className="chat-messages">{messages.map((m,i)=><div className={`message ${m.role}`} key={i}><div className="message-avatar">{m.role==='assistant'?<HeartPulse size={18}/>:<User size={18}/>}</div><p>{m.text}</p></div>)}</div><form className="chat-input" onSubmit={send}><input value={input} onChange={e=>setInput(e.target.value)} placeholder="Ask about a term or prepare for a visit…"/><button aria-label="Send message"><ArrowRight size={18}/></button></form></section><aside className="card ai-tips"><h2>Suggested questions</h2>{['Explain my latest blood pressure','Summarize my recent symptoms','Prepare questions for my doctor'].map(q=><button key={q} onClick={()=>setInput(q)}>{q}<ChevronRight size={15}/></button>)}</aside></div></>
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
  const [appointments,setAppointments]=useState(()=>readStore('afya-appts',[{doctor:'Dr. Daniel Omondi',specialty:'Cardiology',date:'20 Dec 2026',time:'10:30 AM'}]))
  const add=(event:FormEvent<HTMLFormElement>)=>{event.preventDefault();const fd=new FormData(event.currentTarget);const next=[...appointments,{doctor:String(fd.get('doctor')),specialty:String(fd.get('specialty')),date:String(fd.get('date')),time:String(fd.get('time'))}];setAppointments(next);localStorage.setItem('afya-appts',JSON.stringify(next));setOpen(false)}
  return <><PageHeader eyebrow="Care schedule" title="Appointments" action={<button className="primary-button" onClick={()=>setOpen(true)}><CalendarDays size={17}/> Schedule appointment</button>}/><div className="appointment-list">{appointments.map((a,i)=><article className="card appointment-full" key={i}><div className="doctor-avatar">{a.doctor.split(' ').slice(-1)[0][0]}{i}</div><div><span>{a.specialty}</span><strong>{a.doctor}</strong><p>{a.date} · {a.time}</p></div><button className="outline-button">View details</button></article>)}</div>{open&&<Modal title="Schedule appointment" onClose={()=>setOpen(false)}><form className="form-grid" onSubmit={add}><label>Doctor name<input name="doctor" required/></label><label>Specialty<input name="specialty" required/></label><label>Date<input name="date" type="date" required/></label><label>Time<input name="time" type="time" required/></label><button className="primary-button">Save appointment</button></form></Modal>}</>
}

function Analytics() {
  return <><PageHeader eyebrow="Insights" title="Health analytics" action={<button className="outline-button" onClick={() => window.print()}><Download size={17}/> Download report</button>}/><div className="stats-grid"><StatCard icon={<Activity />} tone="teal" label="Measurements" value="48" unit="total" detail="+8 this month"/><StatCard icon={<Pill />} tone="blue" label="Adherence" value="92" unit="%" detail="Excellent"/><StatCard icon={<Stethoscope />} tone="coral" label="Consultations" value="3" unit="this year" detail="On track"/><StatCard icon={<Target />} tone="amber" label="Goals completed" value="2" unit="of 4" detail="50%"/></div><div className="dashboard-grid"><section className="card chart-card"><CardTitle title="Vital measurements"/><ResponsiveContainer width="100%" height={240}><AreaChart data={vitalData}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="day" axisLine={false}/><YAxis axisLine={false}/><Tooltip/><Area type="monotone" dataKey="heart" stroke="#4c86df" fill="#4c86df" fillOpacity={.12}/></AreaChart></ResponsiveContainer></section><section className="card"><CardTitle title="Medication adherence"/><ResponsiveContainer width="100%" height={240}><BarChart data={[{name:'W1',v:90},{name:'W2',v:94},{name:'W3',v:88},{name:'W4',v:92}]}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="name" axisLine={false}/><YAxis hide/><Tooltip/><Bar dataKey="v" fill="#0ea5a0" radius={[6,6,0,0]}/></BarChart></ResponsiveContainer></section></div></>
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return <div className="modal-backdrop" role="dialog" aria-modal="true"><div className="modal"><div className="modal-header"><h2>{title}</h2><button className="icon-button" onClick={onClose}><X size={18}/></button></div>{children}</div></div>
}

export default App
