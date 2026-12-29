import { useRef, useState } from 'react'
import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from 'framer-motion'

type IconName = 'arrow' | 'grid' | 'layers' | 'check' | 'bell' | 'users' | 'menu' | 'close' | 'spark' | 'chevron'

function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  const paths: Record<IconName, React.ReactNode> = {
    arrow: <><path d="M4 12h15"/><path d="m13 6 6 6-6 6"/></>,
    grid: <><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></>,
    layers: <><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/></>,
    check: <><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M9 20h6"/></>,
    users: <><circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6m1 3a5 5 0 0 1 4 5v1"/></>,
    menu: <><path d="M4 7h16M4 12h16M4 17h16"/></>,
    close: <><path d="m6 6 12 12M18 6 6 18"/></>,
    spark: <><path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5L12 2Z"/></>,
    chevron: <path d="m9 6 6 6-6 6"/>,
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}

function Brand() {
  return <a className="brand" href="#home" aria-label="TeamFlow home">
    <svg width="35" height="35" viewBox="0 0 36 36" aria-hidden="true">
      <defs><linearGradient id="brand-gradient" x2="1" y2="1"><stop stopColor="#62f3ed"/><stop offset=".52" stopColor="#48a5ff"/><stop offset="1" stopColor="#a56aff"/></linearGradient></defs>
      <path d="M18 2 34 11 18 20 2 11 18 2Z" fill="url(#brand-gradient)"/>
      <path d="m2 15 16 9 16-9v5l-16 9L2 20v-5Z" fill="url(#brand-gradient)" opacity=".82"/>
      <path d="m2 24 16 9 16-9" stroke="url(#brand-gradient)" strokeWidth="3" fill="none" strokeLinejoin="round"/>
    </svg>
    <span>TeamFlow</span>
  </a>
}

const appUrl = '/login'
const features = [
  { id: 'workspace', icon: 'layers' as const, number: '01', title: 'One shared workspace', text: 'Bring your people and work together in a dedicated space. Keep the team aligned around the same work.' },
  { id: 'tasks', icon: 'check' as const, number: '02', title: 'A board that moves with you', text: 'Create, assign and track tasks across clear stages. Everyone can see what needs attention next.' },
  { id: 'activity', icon: 'bell' as const, number: '03', title: 'Stay in the loop', text: 'See assignment notifications in one place and keep your team aware of the work that matters.' },
]

function Ribbon() {
  const rings = Array.from({ length: 33 }, (_, i) => {
    const x = 25 + i * 36
    const wave = Math.sin(i * .24 - .8)
    return { x, y: 137 + wave * 39, rx: 11 + 8 * Math.abs(Math.cos(i * .19)), ry: 84 + 19 * Math.cos(i * .2), angle: 15 + 9 * wave }
  })
  return <svg className="ribbon" viewBox="0 0 1200 320" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    <defs>
      <radialGradient id="pink-glow"><stop stopColor="#e22db8" stopOpacity=".52"/><stop offset="1" stopColor="#be1ca9" stopOpacity="0"/></radialGradient>
      <radialGradient id="blue-glow"><stop stopColor="#16cfee" stopOpacity=".48"/><stop offset="1" stopColor="#1485ef" stopOpacity="0"/></radialGradient>
      <linearGradient id="metal" x1="0" y1="0" x2="1" y2="1">
        <stop stopColor="#182447"/><stop offset=".15" stopColor="#8c92ff"/><stop offset=".23" stopColor="#f8b7fc"/><stop offset=".31" stopColor="#a83ce9"/><stop offset=".52" stopColor="#273b88"/><stop offset=".7" stopColor="#1384ce"/><stop offset=".83" stopColor="#5befff"/><stop offset="1" stopColor="#1a2266"/>
      </linearGradient>
      <linearGradient id="edge" x1="0" y1="0" x2=".8" y2="1">
        <stop stopColor="#ffbcf4"/><stop offset=".25" stopColor="#d06aff"/><stop offset=".55" stopColor="#428cfb"/><stop offset=".78" stopColor="#6bf4ff"/><stop offset="1" stopColor="#263eb3"/>
      </linearGradient>
      <linearGradient id="reflection-fade" x1="0" y1="0" x2="0" y2="1"><stop stopColor="white" stopOpacity=".34"/><stop offset="1" stopColor="white" stopOpacity="0"/></linearGradient>
      <mask id="reflection-mask"><rect x="0" y="250" width="1200" height="70" fill="url(#reflection-fade)"/></mask>
      <filter id="floor-blur"><feGaussianBlur stdDeviation="2 3"/></filter>
      <g id="discs">
        {rings.map((r, i) => <g key={i} transform={'translate(' + r.x + ' ' + r.y + ') rotate(' + r.angle + ')'}>
          <ellipse cx="5" cy="2" rx={r.rx} ry={r.ry} fill="#111e54" stroke="#325ce0" strokeWidth="2"/>
          <ellipse rx={r.rx} ry={r.ry} fill="url(#metal)" stroke="url(#edge)" strokeWidth="2.5" opacity={i < 3 || i > 29 ? .7 : 1}/>
          <ellipse cx="-1.5" cy="-1" rx={r.rx * .72} ry={r.ry * .91} fill="none" stroke="#b6d9ff" strokeOpacity=".24" strokeWidth="1"/>
        </g>)}
      </g>
    </defs>
    <ellipse cx="310" cy="77" rx="275" ry="80" fill="url(#pink-glow)"/>
    <ellipse cx="880" cy="188" rx="270" ry="108" fill="url(#blue-glow)"/>
    <g mask="url(#reflection-mask)" filter="url(#floor-blur)"><use href="#discs" transform="translate(0 344) scale(1 -.34)"/></g>
    <use href="#discs"/>
  </svg>
}

function Header() {
  const [menu, setMenu] = useState(false)
  return <header className="site-header">
    <div className="header-inner">
      <Brand/>
      <nav className={'main-nav ' + (menu ? 'is-open' : '')} aria-label="Main navigation">
        <a className="nav-active" href="#home" onClick={() => setMenu(false)}>Home</a>
        <a href="#features" onClick={() => setMenu(false)}>Features</a>
        <a href="#about" onClick={() => setMenu(false)}>About</a>
        <a className="mobile-login" href={appUrl}>Log in</a>
      </nav>
      <div className="header-actions">
        <a className="login-link" href={appUrl}>Log in</a>
        <a className="header-cta" href={appUrl}>Get started <Icon name="arrow" size={16}/></a>
        <button className="menu-toggle" aria-label={menu ? 'Close menu' : 'Open menu'} aria-expanded={menu} onClick={() => setMenu(!menu)}><Icon name={menu ? 'close' : 'menu'}/></button>
      </div>
    </div>
  </header>
}

function ProductPreview({ active }: { active: number }) {
  const labels = ['To do', 'In progress', 'Completed']
  const tasks = [
    ['Plan release notes', 'Review milestones', 'Update roadmap'],
    ['Design workspace', 'Build task board', 'Review feedback'],
    ['Define project goals', 'Set up workspace', 'Invite team'],
  ]
  return <div className="preview-frame">
    <div className="preview-window">
      <div className="preview-sidebar">
        <div className="preview-mark"><Icon name="layers" size={22}/></div>
        {(['grid', 'check', 'users', 'bell'] as IconName[]).map((icon, i) =>
          <div key={icon} className={'preview-icon ' + (i === active + 1 || (active === 0 && i === 0) ? 'selected' : '')}><Icon name={icon} size={18}/></div>)}
      </div>
      <div className="preview-content">
        <div className="preview-top"><span>Workspace overview</span><div className="preview-avatar">TF</div></div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={active} initial={{ opacity: 0, y: 7 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }} transition={{ duration: .18 }}>
            <div className="preview-heading">{['Team workspace', 'Task board', 'Recent activity'][active]}</div>
            {active === 0 && <div className="preview-summary"><span className="summary-icon"><Icon name="users"/></span><div><strong>Product team</strong><small>Shared workspace</small></div></div>}
            {active !== 2 ? <div className="mini-board">
              {labels.map((label, i) => <div className="mini-column" key={label}>
                <div className="mini-label"><i className={'dot dot-' + i}/>{label}</div>
                {tasks[i].slice(0, active === 0 ? 2 : 3).map((task, j) => <div key={task} className={'mini-card tone-' + i}>
                  <strong>{task}</strong><span className="mini-lines"/><span className={'mini-avatar avatar-' + i}>{['A', 'J', 'M'][j]}</span>
                </div>)}
              </div>)}
            </div> : <div className="mini-activity">
              {['You were assigned to Design workspace', 'Review feedback is ready', 'Project goals completed'].map((text, i) =>
                <div key={text}><span className={'activity-icon tone-' + i}><Icon name={i === 0 ? 'bell' : 'check'} size={17}/></span><span>{text}<small>{['Just now', 'Earlier today', 'Yesterday'][i]}</small></span></div>)}
            </div>}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
    <div className="preview-caption"><span className="live-dot"/> Product preview <span>Illustrative data</span></div>
  </div>
}

export function LandingPage() {
  const section = useRef<HTMLElement>(null)
  const hero = useRef<HTMLElement>(null)
  const [active, setActive] = useState(0)
  const reduced = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: hero, offset: ['start start', 'end start'] })
  const drift = useTransform(scrollYProgress, [0, 1], [0, 65])
  const { scrollYProgress: featureProgress } = useScroll({ target: section, offset: ['start start', 'end end'] })
  const progress = useTransform(featureProgress, [0, .33, .66, 1], [0, .32, .66, 1])
  useMotionValueEvent(featureProgress, 'change', value => {
    if (!reduced && window.innerWidth > 850 && value >= 0 && value <= 1) {
      setActive(value < .34 ? 0 : value < .67 ? 1 : 2)
    }
  })
  return <div id="home" className="site">
    <Header/>
    <main>
      <section className="hero" ref={hero}>
        <div className="hero-halo"/>
        <motion.div className="hero-copy" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .55 }}>
          <div className="eyebrow"><span className="live-dot"/> TEAM COLLABORATION PLATFORM</div>
          <h1>Work together.<br/><span>Move in sync.</span></h1>
          <p>One place for your team, tasks and updates. Bring your workspace into focus and keep work moving.</p>
          <div className="hero-actions">
            <a className="primary-cta" href={appUrl}>Get started <Icon name="arrow" size={19}/></a>
            <a className="ghost-cta" href="#features">Explore features <span>↓</span></a>
          </div>
        </motion.div>
        <motion.div className="hero-art" style={{ y: reduced ? 0 : drift }}><Ribbon/></motion.div>
        <div className="hero-bottom"><span className="scroll-indicator">↓</span> Scroll to explore</div>
      </section>
      <section id="features" ref={section} className="features-section">
        <div className="section-wrap">
          <div className="section-intro"><div className="eyebrow"><Icon name="spark" size={15}/> THE PLATFORM</div>
            <h2>Everything in its right flow.</h2><p>Explore the tools that bring your team’s work together.</p>
          </div>
          <div className="feature-layout">
            <div className="feature-options">
              {features.map((feature, i) => <button key={feature.id} className={'feature-option ' + (active === i ? 'active' : '')}
                aria-pressed={active === i} onClick={() => setActive(i)}>
                <span className="feature-icon"><Icon name={feature.icon}/></span>
                <span className="feature-body"><small>FEATURE {feature.number}</small><strong>{feature.title}</strong><span>{feature.text}</span></span>
                <Icon name="chevron" size={16}/>
              </button>)}
            </div>
            <div className="sticky-preview">
              <div className="preview-progress"><motion.div style={{ scaleX: reduced ? 1 : progress }}/></div>
              <ProductPreview active={active}/>
            </div>
          </div>
        </div>
      </section>
      <section id="about" className="about-section">
        <div className="section-wrap about-inner">
          <div><div className="eyebrow"><Icon name="layers" size={16}/> ABOUT TEAMFLOW</div><h2>Built for connected work.</h2>
            <p>TeamFlow brings workspace members, tasks and notifications into one collaborative platform.</p></div>
          <a className="primary-cta" href={appUrl}>Open TeamFlow <Icon name="arrow" size={19}/></a>
        </div>
      </section>
    </main>
    <footer><div className="section-wrap footer-inner"><Brand/><span>Team collaboration, in sync.</span><a href="#home">Back to top ↑</a></div></footer>
  </div>
}
