import { useEffect, useRef, useState, type FormEvent } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { AppIcon, AppShell, type AppUser } from './AppShell'
import { TeamFlowLoader } from './TeamFlowLoader'
import { listWorkspaces, listWebhooks, saveWebhook, deleteWebhook, type Webhook } from './teamflowData'
import type { Workspace } from './WorkspacesPage'
import type { WorkspaceMember } from './WorkspaceDetails'
import './webhooks.css'

const supportedEvents = ['task.created', 'task.assigned']
type Modal = { kind: 'create' } | { kind: 'edit' | 'delete'; webhook: Webhook }

function EndpointIcon() {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="5" r="3"/><circle cx="5" cy="18" r="3"/><circle cx="19" cy="18" r="3"/>
    <path d="m10 8-4 7m8-7 4 7M8 18h8"/>
  </svg>
}

// URLs may contain credentials or tokens in their path or query.
function displayEndpoint(url: string) {
  try {
    const parsed = new URL(url)
    return parsed.origin + (parsed.pathname !== '/' || parsed.search || parsed.hash ? '/…' : '')
  } catch { return 'Endpoint URL' }
}

export function WebhooksPage({ user, onLogout, loadMembers }: {
  user: AppUser; onLogout: () => void; loadMembers: (id: number) => Promise<WorkspaceMember[]>
}) {
  const reduced = useReducedMotion()
  const [workspaces, setWorkspaces] = useState<Workspace[] | null>(null)
  const [workspaceId, setWorkspaceId] = useState<number | null>(null)
  const [members, setMembers] = useState<WorkspaceMember[] | null>(null)
  const [hooks, setHooks] = useState<Webhook[] | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [formError, setFormError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [revision, setRevision] = useState(0)
  const [modal, setModal] = useState<Modal | null>(null)
  const [url, setUrl] = useState('')
  const [events, setEvents] = useState<string[]>([])
  const [active, setActive] = useState(true)
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    let current = true
    setError('')
    listWorkspaces().then(items => {
      if (!current) return
      setWorkspaces(items)
      setWorkspaceId(id => items.some(item => item.id === id) ? id : items[0]?.id ?? null)
    }).catch(() => { if (current) setError('Could not load workspaces.') })
    return () => { current = false }
  }, [attempt])

  useEffect(() => {
    if (workspaceId === null) return
    let current = true
    setError('')
    Promise.all([listWebhooks(workspaceId), loadMembers(workspaceId)]).then(([items, team]) => {
      if (current) { setHooks(items); setMembers(team) }
    }).catch(() => { if (current) setError('Could not load webhooks or workspace members.') })
    return () => { current = false }
  }, [workspaceId, loadMembers, revision])

  useEffect(() => {
    if (modal && dialog.current && !dialog.current.open) dialog.current.showModal()
  }, [modal])

  const isAdmin = members?.some(member => member.user_id === user.id && member.role.toLowerCase() === 'admin') ?? false
  function selectWorkspace(id: number) {
    setWorkspaceId(id); setHooks(null); setMembers(null); setError(''); setNotice('')
  }
  function openModal(next: Modal) {
    setUrl(''); setFormError(''); setNotice('')
    setEvents(next.kind === 'edit' ? [...next.webhook.events] : [])
    setActive(next.kind === 'edit' ? next.webhook.is_active : true)
    setModal(next)
  }
  function toggleEvent(event: string) {
    setEvents(previous => previous.includes(event) ? previous.filter(item => item !== event) : [...previous, event])
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!modal || workspaceId === null || busyRef.current || !isAdmin) return
    if (modal.kind !== 'delete') {
      if (!events.length) { setFormError('Select at least one event.'); return }
      if (modal.kind === 'create' || url.trim()) {
        try {
          const parsed = new URL(url.trim())
          if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error()
        } catch { setFormError('Enter a valid HTTP or HTTPS URL.'); return }
      }
    }
    busyRef.current = true; setBusy(true); setFormError('')
    try {
      if (modal.kind === 'delete') await deleteWebhook(workspaceId, modal.webhook.id)
      else await saveWebhook(workspaceId, {
        ...(url.trim() ? { url: url.trim() } : {}), events,
        ...(modal.kind === 'edit' ? { is_active: active } : {}),
      }, modal.kind === 'edit' ? modal.webhook.id : undefined)
      setNotice(modal.kind === 'delete' ? 'Webhook deleted.' : modal.kind === 'edit' ? 'Webhook updated.' : 'Webhook created.')
      dialog.current?.close()
      setRevision(n => n + 1)
    } catch { setFormError('Could not complete the webhook action. Please try again.') }
    finally { busyRef.current = false; setBusy(false) }
  }

  return <AppShell user={user} onLogout={onLogout} page="webhooks">
    <section className="dashboard-welcome webhooks-heading">
      <div><div className="login-eyebrow"><span/> WORKSPACE INTEGRATIONS</div>
        <h1>Webhooks</h1><p>Manage event delivery for your workspace integrations.</p></div>
      {isAdmin && <button className="workspace-primary" onClick={() => openModal({ kind: 'create' })}><AppIcon name="plus"/> Create webhook</button>}
    </section>
    {workspaces && workspaces.length > 0 && <label className="webhooks-workspace">Workspace
      <select value={workspaceId ?? ''} disabled={busy} onChange={event => selectWorkspace(Number(event.target.value))}>
        {workspaces.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
    </label>}
    {notice && <p className="webhooks-notice" role="status">{notice}</p>}
    {error && <div className="dashboard-panel webhooks-error" role="alert"><p>{error}</p>
      <button className="workspace-secondary" onClick={() => { setAttempt(n => n + 1); setRevision(n => n + 1) }}>Try again</button>
    </div>}
    {!workspaces && !error ? <div className="dashboard-panel"><TeamFlowLoader label="Loading workspaces..."/></div>
      : workspaces?.length === 0 ? <div className="dashboard-panel webhooks-empty"><span className="dashboard-icon"><EndpointIcon/></span>
        <h2>No workspaces yet</h2><p>Create a workspace before adding webhooks.</p><a className="workspace-secondary" href="/workspaces">Go to workspaces</a></div>
      : !hooks && !error ? <div className="dashboard-panel"><TeamFlowLoader label="Loading webhooks..."/></div>
      : hooks?.length === 0 ? <div className="dashboard-panel webhooks-empty"><span className="dashboard-icon"><EndpointIcon/></span>
        <h2>No webhooks yet</h2><p>Workspace integrations will appear here.</p>
        {isAdmin && <button className="workspace-primary" onClick={() => openModal({ kind: 'create' })}>Create webhook</button>}</div>
      : hooks && <div className="webhooks-grid">
        <AnimatePresence initial={false}>{hooks.map((hook, index) => <motion.article key={hook.id}
          className="dashboard-panel webhook-card" initial={reduced ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }} exit={reduced ? undefined : { opacity: 0 }}
          whileHover={reduced ? undefined : { y: -3 }}
          transition={{ duration: reduced ? 0 : .22, delay: reduced ? 0 : Math.min(index, 5) * .025 }}>
          <div className="webhook-card-top"><span className="dashboard-icon"><EndpointIcon/></span>
            <span className={'webhook-status' + (hook.is_active ? ' is-active' : '')}>{hook.is_active ? 'Active' : 'Inactive'}</span></div>
          <h2>{displayEndpoint(hook.url)}</h2>
          <p>Subscribed events</p><div className="webhook-events">{hook.events.map(event => <span key={event}>{event}</span>)}</div>
          {isAdmin && <div className="webhook-actions">
            <button className="workspace-secondary" onClick={() => openModal({ kind: 'edit', webhook: hook })}>Edit</button>
            <button className="workspace-remove" onClick={() => openModal({ kind: 'delete', webhook: hook })}>Delete</button>
          </div>}
        </motion.article>)}</AnimatePresence>
      </div>}
    <dialog className="workspace-dialog" ref={dialog} aria-labelledby="webhook-dialog-title"
      onCancel={event => { if (busyRef.current) event.preventDefault() }}
      onClose={() => { setModal(null); setUrl(''); setFormError('') }}>
      {modal && <form onSubmit={submit}>
        <h2 id="webhook-dialog-title">{modal.kind === 'create' ? 'Create webhook' : modal.kind === 'edit' ? 'Edit webhook' : 'Delete webhook?'}</h2>
        {modal.kind === 'delete' ? <p>Permanently delete this webhook?</p> : <>
          <label htmlFor="webhook-url">{modal.kind === 'edit' ? 'Replacement URL (optional)' : 'Endpoint URL'}</label>
          <input id="webhook-url" type="url" value={url} onChange={event => setUrl(event.target.value)}
            required={modal.kind === 'create'} placeholder="https://example.com/webhook" disabled={busy} autoComplete="off"/>
          <fieldset className="webhook-event-options"><legend>Event subscriptions</legend>
            {[...new Set([...supportedEvents, ...events])].map(event => <label key={event}>
              <input type="checkbox" checked={events.includes(event)} onChange={() => toggleEvent(event)} disabled={busy}/> {event}
            </label>)}
          </fieldset>
          {modal.kind === 'edit' && <label className="webhook-checkbox"><input type="checkbox" checked={active}
            onChange={event => setActive(event.target.checked)} disabled={busy}/> Active</label>}
        </>}
        {formError && <p className="webhooks-error" role="alert">{formError}</p>}
        <div className="workspace-dialog-actions">
          <button type="button" className="workspace-secondary" disabled={busy} onClick={() => dialog.current?.close()}>Cancel</button>
          <button type="submit" className={modal.kind === 'delete' ? 'workspace-remove' : 'workspace-primary'} disabled={busy}>
            {busy ? 'Working…' : modal.kind === 'delete' ? 'Delete webhook' : 'Save webhook'}
          </button>
        </div>
      </form>}
    </dialog>
  </AppShell>
}
