import { useEffect, type ReactNode } from 'react'
import { listNotifications } from './teamflowData'
import { updateUnreadCount, useUnreadCount } from './notificationCount'
import { UserAvatar } from './Avatar'

import './dashboard.css'

export type AppUser = { id: number; name?: string; email?: string; created_at?: string }

export function AppIcon({ name }: { name: 'grid' | 'layers' | 'user' | 'plus' | 'tasks' | 'bell' | 'webhook' | 'info' }) {
  const paths = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></>,
    layers: <><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/></>,
    user: <><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></>,
    plus: <path d="M12 5v14M5 12h14"/>,
    info: <><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9h.01"/></>,
    webhook: <><circle cx="12" cy="5" r="3"/><circle cx="5" cy="18" r="3"/><circle cx="19" cy="18" r="3"/><path d="m10 8-4 7m8-7 4 7M8 18h8"/></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></>,
    tasks: <><rect x="4" y="3" width="16" height="18" rx="3"/><path d="m8 12 3 3 5-6"/></>,
  }
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}

export function AppShell({ user, onLogout, page, children }: {
  user: AppUser; onLogout: () => void; page: 'dashboard' | 'workspaces' | 'tasks' | 'notifications' | 'webhooks' | 'account' | 'about'; children: ReactNode
}) {
  const unreadCount = useUnreadCount()
  useEffect(() => {
    if (page === 'notifications') return
    let active = true
    let pending = false
    const refresh = async () => {
      if (document.visibilityState !== 'visible' || pending) return
      pending = true
      try {
        const items = await listNotifications()
        if (active) updateUnreadCount(items)
      } catch {
        // Keep the last known count until the next successful refresh.
      } finally {
        pending = false
      }
    }
    void refresh()
    const timer = window.setInterval(() => void refresh(), 60000)
    const onVisible = () => { if (document.visibilityState === 'visible') void refresh() }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      active = false
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [page, user.id])

  return <div className="dashboard-site">
    <aside className="dashboard-sidebar">
      <a className="login-brand" href="/"><span className="dashboard-brand-mark"><AppIcon name="layers"/></span> TeamFlow</a>
      <nav aria-label="Application navigation" className="dashboard-nav">
        <a href="/dashboard" className={page === 'dashboard' ? 'current' : undefined} aria-current={page === 'dashboard' ? 'page' : undefined}><AppIcon name="grid"/> Overview</a>
        <a href="/workspaces" className={page === 'workspaces' ? 'current' : undefined} aria-current={page === 'workspaces' ? 'page' : undefined}><AppIcon name="layers"/> Workspaces</a>
        <a href="/tasks" className={page === 'tasks' ? 'current' : undefined} aria-current={page === 'tasks' ? 'page' : undefined}><AppIcon name="tasks"/> Tasks</a>
        <a href="/notifications" className={page === 'notifications' ? 'current' : undefined} aria-current={page === 'notifications' ? 'page' : undefined}><AppIcon name="bell"/> Notifications{unreadCount > 0 && <span className="nav-unread-badge" aria-label={unreadCount + ' unread notifications'}>{unreadCount}</span>}</a>
        <a href="/webhooks" className={page === 'webhooks' ? 'current' : undefined} aria-current={page === 'webhooks' ? 'page' : undefined}><AppIcon name="webhook"/> Webhooks</a>
        <a href="/about" className={page === 'about' ? 'current' : undefined} aria-current={page === 'about' ? 'page' : undefined}><AppIcon name="info"/> About</a>
        <a href="/account" className={page === 'account' ? 'current' : undefined} aria-current={page === 'account' ? 'page' : undefined}><AppIcon name="user"/> Account</a>
      </nav>
      <button className="dashboard-logout" type="button" onClick={onLogout}>Log out</button>
    </aside>
    <main className="dashboard-main">
      <header className="dashboard-header">
        <span>TeamFlow / {page === 'dashboard' ? 'Dashboard' : page === 'tasks' ? 'Tasks' : page === 'notifications' ? 'Notifications' : page === 'webhooks' ? 'Webhooks' : page === 'account' ? 'Account' : page === 'about' ? 'About' : 'Workspaces'}</span>
        <span className="dashboard-user-chip"><UserAvatar userId={user.id} name={user.name}/> {user.name || 'Account'}</span>
      </header>
      {children}
    </main>
  </div>
}
