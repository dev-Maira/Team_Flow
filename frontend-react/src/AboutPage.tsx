import { motion, useReducedMotion } from 'framer-motion'
import { AppShell, type AppUser } from './AppShell'
import './about-page.css'

const problems = [
  { icon: 'scatter', title: 'Scattered work', text: 'Tasks spread across chats and documents make the latest update hard to find.' },
  { icon: 'people', title: 'Unclear ownership', text: 'Without a shared view of assignments, responsibilities can fall between teammates.' },
  { icon: 'clock', title: 'Missed deadlines', text: 'Hidden due dates leave teams reacting when work is already overdue.' },
] as const

const steps = [
  { icon: 'layers', title: 'Create a workspace', text: 'Give each project or team a shared home.' },
  { icon: 'people', title: 'Bring your team together', text: 'Add members and establish workspace roles.' },
  { icon: 'tasks', title: 'Assign tasks', text: 'Set clear owners and add the context they need.' },
  { icon: 'clock', title: 'Track deadlines', text: 'Keep due dates and task status in view.' },
  { icon: 'check', title: 'Complete work together', text: 'Follow progress and stay informed through updates.' },
] as const

type Glyph = 'scatter' | 'people' | 'clock' | 'layers' | 'tasks' | 'check' | 'bell'

function GlyphIcon({ name }: { name: Glyph }) {
  const paths = {
    scatter: <><rect x="3" y="4" width="7" height="6" rx="1.5"/><rect x="14" y="3" width="7" height="6" rx="1.5"/><rect x="8" y="15" width="8" height="6" rx="1.5"/><path d="m6 12 2 2m9-3-2 3"/></>,
    people: <><circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6m1 3a5 5 0 0 1 4 5"/></>,
    clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/></>,
    layers: <><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/></>,
    tasks: <><rect x="5" y="3" width="14" height="18" rx="3"/><path d="m8 10 2 2 5-5m-7 9h8"/></>,
    check: <><circle cx="12" cy="12" r="9"/><path d="m7 12 3 3 7-7"/></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></>,
  }
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}

function ProblemVisual({ kind }: { kind: typeof problems[number]['icon'] }) {
  return <svg className="tf-problem-graphic" viewBox="0 0 200 62" fill="none" aria-hidden="true">
    {kind === 'scatter' ? <>
      <g stroke="currentColor" strokeWidth="1.4" fill="#203650">
        <rect x="8" y="9" width="48" height="27" rx="5" transform="rotate(-8 32 22)"/>
        <rect x="74" y="27" width="50" height="26" rx="5" transform="rotate(6 99 40)"/>
        <rect x="144" y="7" width="45" height="27" rx="5" transform="rotate(-5 166 20)"/>
      </g>
      <path d="M18 18h27m-26 6h18m47 12h28m-27 7h19m67-26h24m-23 6h15" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
      <path d="m58 28 11 4m60 3 11-10" stroke="currentColor" strokeDasharray="3 4" opacity=".65"/>
    </> : kind === 'people' ? <>
      <g stroke="currentColor" strokeWidth="1.6">
        {[24, 98, 172].map((x, index) => <g key={x} transform={'translate(' + x + ' ' + (index === 1 ? 38 : 23) + ')'}>
          <circle r="15" fill="#29294c"/><circle cy="-4" r="4"/><path d="M-8 8a8 8 0 0 1 16 0"/>
        </g>)}
        <path d="m42 25 21 7m54 0 35-8" strokeDasharray="3 5"/>
      </g>
    </> : <>
      <g stroke="currentColor" strokeWidth="1.6">
        <rect x="30" y="10" width="60" height="42" rx="7" fill="#1b3545"/>
        <path d="M30 22h60m-47-16v9m34-9v9m-35 17h10m8 0h10m-28 9h10"/>
        <circle cx="137" cy="31" r="20" fill="#1b3545"/><path d="M137 18v13l9 5"/>
        <path d="M96 31h17" strokeDasharray="3 5"/>
      </g>
    </>}
  </svg>
}

function CollaborationScene({ reduced }: { reduced: boolean | null }) {
  const float = (distance: number, duration: number) => reduced ? {} : {
    y: [0, -distance, 0], transition: { duration, repeat: Infinity, ease: 'easeInOut' as const },
  }
  return <svg className="tf-about-scene" viewBox="0 0 620 450" role="img" aria-label="Illustration of connected workspace, task and notification panels">
    <defs>
      <linearGradient id="tf-scene-edge" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#55e7f5"/><stop offset=".52" stopColor="#409aff"/><stop offset="1" stopColor="#ab72ff"/></linearGradient>
      <linearGradient id="tf-scene-glass" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#24476a"/><stop offset=".55" stopColor="#172b49"/><stop offset="1" stopColor="#191d39"/></linearGradient>
      <linearGradient id="tf-scene-card" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#22567a"/><stop offset="1" stopColor="#333063"/></linearGradient>
      <radialGradient id="tf-scene-halo"><stop stopColor="#397fff" stopOpacity=".38"/><stop offset="1" stopColor="#397fff" stopOpacity="0"/></radialGradient>
      <pattern id="tf-scene-grid" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M32 0H0V32" fill="none" stroke="#688cce" strokeOpacity=".13"/></pattern>
      <filter id="tf-scene-blur" x="-60%" y="-100%" width="220%" height="300%"><feGaussianBlur stdDeviation="12"/></filter>
    </defs>
    <ellipse cx="320" cy="230" rx="300" ry="210" fill="url(#tf-scene-halo)"/>
    <rect x="20" y="20" width="580" height="410" rx="25" fill="url(#tf-scene-grid)"/>
    <g fill="none" stroke="url(#tf-scene-edge)" strokeOpacity=".42">
      <path d="M50 343 302 418 571 320 321 248Z"/><path d="M92 330 304 393 527 313 319 264Z"/>
      <path d="m142 315 163 49 172-62M191 300l114 35 124-45M105 359l260-95m-205 111 258-95m-207 110 259-95m-208 110 259-95" strokeOpacity=".22"/>
    </g>
    <ellipse cx="319" cy="338" rx="162" ry="22" fill="#326eff" opacity=".28" filter="url(#tf-scene-blur)"/>
    <g className="tf-scene-connections" fill="none" stroke="url(#tf-scene-edge)" strokeWidth="2" strokeDasharray="5 7">
      <path d="M107 249 72 209 137 183"/><path d="m451 153 44-46 64 21"/><path d="m420 307 66 32 61-25"/>
    </g>
    <g fill="#71e5ff"><circle cx="72" cy="209" r="4"/><circle cx="495" cy="107" r="4"/><circle cx="486" cy="339" r="4"/></g>
    <g transform="translate(143 130) skewY(-13)">
      <path d="M0 8 8 0H316L324 8V218l-8 8H8L0 218Z" fill="#20375b" stroke="#4d79bc" strokeOpacity=".7"/>
      <g transform="translate(0 -5)">
        <rect width="316" height="218" rx="13" fill="url(#tf-scene-glass)" stroke="url(#tf-scene-edge)" strokeWidth="1.5"/>
        <path d="M0 36h316" stroke="#7399d1" strokeOpacity=".45"/>
        <g fill="#70e0f0"><circle cx="15" cy="18" r="3"/><circle cx="26" cy="18" r="3" opacity=".65"/><circle cx="37" cy="18" r="3" opacity=".4"/></g>
        <text x="55" y="22" fill="#e0eeff" fontSize="11" fontWeight="700">Workspace overview</text>
        {[0, 1, 2].map((col) => <g key={col} transform={'translate(' + (12 + col * 99) + ' 49)'}>
          <text y="10" fill={['#9bdcf9', '#c5b1ff', '#8de4d3'][col]} fontSize="9" fontWeight="700">{['To do', 'In progress', 'Completed'][col]}</text>
          {[0, 1].map(row => <g key={row} transform={'translate(0 ' + (20 + row * 68) + ')'}>
            <rect width="92" height="59" rx="7" fill="url(#tf-scene-card)" stroke={['#3e91c3', '#8062bb', '#388d89'][col]} strokeOpacity=".9"/>
            <path d="M9 13h55M9 21h69M9 29h38" stroke={['#80d3f7', '#b5a0f6', '#80d9ca'][col]} strokeWidth="3" strokeLinecap="round" opacity=".7"/>
            <circle cx="76" cy="47" r="6" fill={['#3faad9', '#946bea', '#31b6a0'][col]}/>
          </g>)}
        </g>)}
      </g>
    </g>
    <g transform="translate(31 240) skewY(-13)">
      <motion.g animate={float(7, 4.8)}>
        <rect x="3" y="5" width="151" height="78" rx="12" fill="#101d37" stroke="#465ca1"/>
        <rect width="151" height="78" rx="12" fill="url(#tf-scene-glass)" stroke="#64bfff"/>
        <rect x="11" y="13" width="26" height="26" rx="7" fill="#286c9d"/>
        <path d="m17 26 5 5 10-12" fill="none" stroke="#a6efff" strokeWidth="2.5" strokeLinecap="round"/>
        <text x="45" y="24" fill="#e8f5ff" fontSize="11" fontWeight="700">Task assigned</text>
        <path d="M45 34h86M12 52h120M12 62h76" stroke="#7eaed4" strokeWidth="3" strokeLinecap="round" opacity=".6"/>
      </motion.g>
    </g>
    <g transform="translate(425 64) skewY(-13)">
      <motion.g animate={float(9, 5.5)}>
        <rect x="3" y="5" width="160" height="65" rx="12" fill="#19213e" stroke="#6e53ab"/>
        <rect width="160" height="65" rx="12" fill="url(#tf-scene-glass)" stroke="#ae83ff"/>
        <circle cx="23" cy="24" r="13" fill="#6147a5"/>
        <path d="M18 24c0-8 10-8 10 0l2 4H16l2-4m3 7h4" stroke="#e4d5ff" strokeWidth="1.5" fill="none" strokeLinecap="round"/>
        <text x="44" y="23" fill="#f1eaff" fontSize="11" fontWeight="700">Notification</text>
        <path d="M44 34h94M13 50h104" stroke="#ad95e9" strokeWidth="3" strokeLinecap="round" opacity=".6"/>
      </motion.g>
    </g>
    <g transform="translate(439 304) skewY(-13)">
      <motion.g animate={float(6, 4.2)}>
        <rect width="132" height="54" rx="10" fill="url(#tf-scene-glass)" stroke="#51d9d4"/>
        <circle cx="19" cy="20" r="9" fill="#258f9e"/><path d="m15 20 3 3 6-7" fill="none" stroke="#c2fff4" strokeWidth="2"/>
        <text x="35" y="24" fill="#d6fff8" fontSize="10" fontWeight="700">On track</text>
        <path d="M13 40h104" stroke="#3c667a" strokeWidth="4" strokeLinecap="round"/><path d="M13 40h70" stroke="#52d9d1" strokeWidth="4" strokeLinecap="round"/>
      </motion.g>
    </g>
    <g className="tf-scene-sparks" fill="#91dfff"><circle cx="92" cy="103" r="2"/><circle cx="565" cy="227" r="2.5"/><circle cx="119" cy="370" r="2"/><circle cx="362" cy="49" r="2"/></g>
  </svg>
}

export function AboutPage({ user, onLogout }: { user: AppUser; onLogout: () => void }) {
  const reduced = useReducedMotion()
  const reveal = {
    initial: reduced ? false as const : { opacity: 0, y: 16 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: .15 },
    transition: { duration: reduced ? 0 : .45 },
  }
  return <AppShell user={user} onLogout={onLogout} page="about">
    <article className="tf-about">
      <section className="tf-about-hero">
        <motion.div className="tf-about-hero-copy" initial={reduced ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduced ? 0 : .5 }}>
          <div className="tf-about-kicker"><span/> ABOUT TEAMFLOW</div>
          <h1>Work in Sync.<br/><em>Achieve More.</em></h1>
          <p>TeamFlow brings workspaces, tasks and team updates together, giving every project a clear place to move forward.</p>
          <div className="tf-about-actions"><a href="#how-it-works" className="tf-about-primary">Explore the workflow <span aria-hidden="true">→</span></a><a href="/workspaces" className="tf-about-secondary">View workspaces</a></div>
        </motion.div>
        <div className="tf-about-art"><CollaborationScene reduced={reduced}/></div>
      </section>

      <motion.section className="tf-about-section" {...reveal}>
        <div className="tf-about-kicker"><span/> THE CHALLENGE</div>
        <h2>When work loses its connection</h2>
        <p className="tf-about-lead">Small gaps in visibility can become big obstacles for a team.</p>
        <div className="tf-problem-grid">{problems.map((item, index) => <div className="tf-problem" key={item.title}>
          <div className="tf-problem-visual"><ProblemVisual kind={item.icon}/><span>0{index + 1}</span></div>
          <h3>{item.title}</h3><p>{item.text}</p>
        </div>)}</div>
      </motion.section>

      <motion.section className="tf-about-section tf-solution" {...reveal}>
        <div className="tf-about-kicker"><span/> THE TEAMFLOW SOLUTION</div>
        <h2>One connected view of the work</h2>
        <p className="tf-about-lead">Each part of the workflow connects to the next, from shared spaces to timely updates.</p>
        <div className="tf-solution-flow" aria-label="Connected TeamFlow features">
          {([{ icon: 'layers', label: 'Workspaces' }, { icon: 'tasks', label: 'Tasks' }, { icon: 'people', label: 'Assignments' }, { icon: 'clock', label: 'Deadlines' }, { icon: 'bell', label: 'Notifications' }] as { icon: Glyph; label: string }[]).map(item =>
            <div className="tf-solution-node" key={item.label}><span><GlyphIcon name={item.icon}/></span><strong>{item.label}</strong></div>)}
        </div>
      </motion.section>

      <motion.section id="how-it-works" className="tf-about-section" {...reveal}>
        <div className="tf-about-kicker"><span/> HOW IT WORKS</div>
        <h2>From workspace to completed work</h2>
        <div className="tf-steps">{steps.map((step, index) => <div className="tf-step" key={step.title}>
          <div className="tf-step-marker"><GlyphIcon name={step.icon}/></div>
          <span className="tf-step-number">STEP 0{index + 1}</span><h3>{step.title}</h3><p>{step.text}</p>
        </div>)}</div>
      </motion.section>

      <motion.section className="tf-vision" {...reveal}>
        <div><div className="tf-about-kicker"><span/> OUR VISION</div>
          <h2>Clarity for every team.</h2>
          <p>We envision a workspace where ownership is visible, deadlines are understood and progress is shared. TeamFlow helps teams spend less time piecing together updates and more time doing productive, coordinated work.</p>
        </div>
        <svg viewBox="0 0 180 180" className="tf-vision-orbit" aria-hidden="true" fill="none">
          <g stroke="currentColor"><circle cx="90" cy="90" r="26"/><ellipse cx="90" cy="90" rx="75" ry="31" transform="rotate(-35 90 90)"/><ellipse cx="90" cy="90" rx="75" ry="31" transform="rotate(35 90 90)"/><circle cx="90" cy="90" r="58" strokeDasharray="2 6"/></g>
          <g fill="currentColor"><circle cx="29" cy="54" r="4"/><circle cx="148" cy="118" r="4"/><circle cx="90" cy="90" r="5"/></g>
        </svg>
      </motion.section>
      <footer className="tf-about-credit">Designed and developed by Maira F.</footer>
    </article>
  </AppShell>
}
