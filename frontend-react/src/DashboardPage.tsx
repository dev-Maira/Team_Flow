import { motion } from 'framer-motion'
import { AppIcon, AppShell, type AppUser } from './AppShell'
import { DashboardStats } from './DashboardStats'

export function DashboardPage({ user, onLogout }: { user: AppUser; onLogout: () => void }) {
  return <AppShell user={user} onLogout={onLogout} page="dashboard">
    <motion.section className="dashboard-welcome" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .3 }}>
      <div className="login-eyebrow"><span/> WORKSPACE OVERVIEW</div>
      <h1>Welcome{user.name ? ', ' + user.name : ' to TeamFlow'}</h1>
      <p>Your team’s workspace overview.</p>
    </motion.section>
    <div className="dashboard-overview">
      <DashboardStats />
      <section className="dashboard-panel dashboard-account-panel" id="account">
        <div className="dashboard-panel-title"><span className="dashboard-icon violet"><AppIcon name="user"/></span><h2>Account</h2></div>
        <dl className="dashboard-details">
          {user.name && <><dt>Name</dt><dd>{user.name}</dd></>}
          {user.email && <><dt>Email</dt><dd>{user.email}</dd></>}
        </dl>
      </section>
    </div>
  </AppShell>
}
