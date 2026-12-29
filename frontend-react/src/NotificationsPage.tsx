import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { AppIcon, AppShell, type AppUser } from './AppShell'
import { TeamFlowLoader } from './TeamFlowLoader'
import { listNotifications, markNotificationRead, type TeamNotification } from './teamflowData'
import './notifications.css'
import { getPreferences } from './preferences'
import { updateUnreadCount } from './notificationCount'

type Filter = 'all' | 'unread' | 'read'

function BellIcon() {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>
  </svg>
}

export function NotificationsPage({ user, onLogout }: { user: AppUser; onLogout: () => void }) {
  const reduced = useReducedMotion()
  const [items, setItems] = useState<TeamNotification[] | null>(null)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [filter, setFilter] = useState<Filter>(() => getPreferences().notificationView)
  const [refreshing, setRefreshing] = useState(false)
  const [busy, setBusy] = useState<number[]>([])
  const busyRef = useRef(new Set<number>())
  const generation = useRef(0)
  const mounted = useRef(false)

  const refresh = useCallback(async () => {
    if (busyRef.current.size) return
    const current = ++generation.current
    setRefreshing(true)
    setError('')
    try {
      const data = await listNotifications()
      if (mounted.current && generation.current === current) setItems(data)
    } catch {
      if (mounted.current && generation.current === current) setError('Could not load notifications. Please try again.')
    } finally {
      if (mounted.current && generation.current === current) setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    mounted.current = true
    void refresh()
    const onVisible = () => { if (document.visibilityState === 'visible') void refresh() }
    const timer = window.setInterval(onVisible, 60000)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(timer)
      mounted.current = false
      generation.current++
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [refresh])

  useEffect(() => {
    if (items) updateUnreadCount(items)
  }, [items])

  async function markRead(id: number) {
    if (busyRef.current.has(id)) return
    busyRef.current.add(id)
    generation.current++
    setRefreshing(false)
    setBusy([...busyRef.current])
    setActionError('')
    setItems(previous => previous?.map(item => item.id === id ? { ...item, is_read: true } : item) ?? null)
    try {
      await markNotificationRead(id)
    } catch {
      if (mounted.current) {
        setItems(previous => previous?.map(item => item.id === id ? { ...item, is_read: false } : item) ?? null)
        setActionError('Could not mark the notification as read. Please try again.')
      }
    } finally {
      busyRef.current.delete(id)
      if (mounted.current) {
        setBusy([...busyRef.current])
        if (!busyRef.current.size) void refresh()
      }
    }
  }

  const unread = items?.filter(item => !item.is_read).length ?? 0
  const visible = (items ?? []).filter(item => filter === 'all' || (filter === 'read' ? item.is_read : !item.is_read))
  return <AppShell user={user} onLogout={onLogout} page="notifications">
    <section className="dashboard-welcome notifications-heading">
      <div><div className="login-eyebrow"><span/> TEAM UPDATES</div>
        <h1>Notifications</h1><p>Stay up to date with your workspace activity.</p></div>
      <button className="workspace-secondary" type="button" disabled={refreshing || busy.length > 0} onClick={() => void refresh()}>
        {refreshing ? 'Refreshing…' : 'Refresh'}
      </button>
    </section>
    <section className="notifications-panel" aria-label="Notification inbox">
      <div className="notifications-toolbar">
        <div className="notifications-filters" aria-label="Filter notifications">
          {(['all', 'unread', 'read'] as const).map(value => <button key={value} type="button"
            aria-pressed={filter === value} onClick={() => setFilter(value)}>
            {value[0].toUpperCase() + value.slice(1)}
          </button>)}
        </div>
        {items && <span className="notifications-count" aria-live="polite">{unread} unread</span>}
      </div>
      {actionError && <p className="notifications-error" role="alert">{actionError}</p>}
      {error && <div className="notifications-error" role="alert"><p>{error}</p>
        <button className="workspace-secondary" onClick={() => void refresh()} disabled={refreshing}>Try again</button></div>}
      {!items && !error ? <div className="dashboard-panel"><TeamFlowLoader label="Loading notifications..."/></div>
        : items && visible.length === 0 ? <div className="dashboard-panel notifications-empty">
          <span className="dashboard-icon"><BellIcon/></span>
          <h2>{filter === 'all' ? 'No notifications yet' : 'No ' + filter + ' notifications'}</h2>
          <p>{filter === 'all' ? 'Workspace updates will appear here.' : 'Choose another filter to see your inbox.'}</p>
        </div> : <div className="notifications-list">
          <AnimatePresence initial={false}>
            {visible.map(item => <motion.article key={item.id} layout={!reduced}
              className={'dashboard-panel notification-card' + (item.is_read ? '' : ' notification-card--unread')}
              initial={reduced ? false : { opacity: 0, y: 7 }} animate={{ opacity: 1, y: 0 }}
              exit={reduced ? undefined : { opacity: 0, y: -5 }} transition={{ duration: reduced ? 0 : .2 }}>
              <span className="dashboard-icon"><BellIcon/></span>
              <div className="notification-content">
                <div className="notification-meta">
                  <span>{item.task_id !== null ? 'Task update' : 'Workspace update'}</span>
                  <span className="notification-read-state">{item.is_read ? 'Read' : 'Unread'}</span>
                </div>
                <p>{item.message}</p>
                <time dateTime={item.created_at}>{new Date(item.created_at).toLocaleString()}</time>
              </div>
              {!item.is_read && <button className="workspace-secondary" type="button" disabled={busy.includes(item.id)}
                onClick={() => void markRead(item.id)}>Mark as read</button>}
            </motion.article>)}
          </AnimatePresence>
        </div>}
    </section>
  </AppShell>
}
