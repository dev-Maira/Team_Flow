import { TeamFlowLoader } from './TeamFlowLoader'
import { invalidateWorkspaceList } from './teamflowData'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { AppIcon, AppShell, type AppUser } from './AppShell'
import { WorkspaceDetails, type WorkspaceMember } from './WorkspaceDetails'
import './workspaces.css'
import './workspace-design.css'
import './workspace-motion.css'

// Fields match WorkSpaceResponse.
export type Workspace = { id: number; name: string; created_at: string }
type WorkspaceOperations = {
  list?: () => Promise<Workspace[]>
  create?: (name: string) => Promise<Workspace>
  open?: (id: number) => void
  members?: (id: number) => Promise<WorkspaceMember[]>
  addMember?: (workspaceId: number, email: string) => Promise<void>
  removeMember?: (workspaceId: number, userId: number) => Promise<void>
  deleteWorkspace?: (workspaceId: number) => Promise<void>
}
type Props = { user: AppUser; onLogout: () => void; operations?: WorkspaceOperations }

type ListState =
  | { kind: 'unavailable' | 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; items: Workspace[] }

function WorkspaceCard({ item, user, loadMembers, onOpen, index }: {
  index: number; item: Workspace; user: AppUser; loadMembers?: (id: number) => Promise<WorkspaceMember[]>; onOpen: () => void
}) {
  const reducedMotion = useReducedMotion()
  const [members, setMembers] = useState<WorkspaceMember[] | null>(null)
  const [memberAttempt, setMemberAttempt] = useState(0)
  const [memberLoadFailed, setMemberLoadFailed] = useState(false)
  useEffect(() => {
    if (!loadMembers) return
    let active = true
    setMemberLoadFailed(false)
    loadMembers(item.id)
      .then(data => { if (active) setMembers(data) })
      .catch(() => { if (active) setMemberLoadFailed(true) })
    return () => { active = false }
  }, [item.id, loadMembers, memberAttempt])
  const role = members?.find(member => member.user_id === user.id)?.role
  return <motion.article className="dashboard-panel workspace-card"
    initial={reducedMotion ? false : { opacity: 0, y: 10 }}
    animate={{ opacity: 1, y: 0 }}
    whileHover={reducedMotion ? undefined : { y: -4 }}
    transition={{ duration: .25, delay: reducedMotion ? 0 : Math.min(index, 5) * .035, ease: 'easeOut' }}>
    <div className="workspace-card-top">
      <span className="workspace-card-icon"><AppIcon name="layers"/></span>
      {role && <span className="workspace-badge">{role.toUpperCase()}</span>}
    </div>
    <h2>{item.name}</h2>
    <div className="workspace-meta">
      {members && <span>{members.length} {members.length === 1 ? 'member' : 'members'}</span>}
      {memberLoadFailed && <span role="status">Member information unavailable</span>}
      {memberLoadFailed && <button type="button" className="workspace-member-retry" onClick={() => setMemberAttempt(n => n + 1)}>Retry</button>}
      <span>Created {new Date(item.created_at).toLocaleDateString()}</span>
    </div>
    <div className="workspace-card-actions">
      <button type="button" className="workspace-secondary workspace-open" onClick={onOpen} aria-label={'Open workspace ' + item.name}>Open workspace →</button>

    </div>
  </motion.article>
}

export function WorkspacesPage({ user, onLogout, operations }: Props) {
  const reducedMotion = useReducedMotion()
  const list = operations?.list
  const create = operations?.create
  const [state, setState] = useState<ListState>({ kind: list ? 'loading' : 'unavailable' })
  const [refreshError, setRefreshError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const dialog = useRef<HTMLDialogElement>(null)
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<Workspace | null>(null)
  
  const memberRequests = useRef(new Map<number, Promise<WorkspaceMember[]>>())
  const memberResults = useRef(new Map<number, WorkspaceMember[]>())

  const loadWorkspaceMembers = useCallback((workspaceId: number) => {
    const cachedRequest = memberRequests.current.get(workspaceId)
    if (cachedRequest) return cachedRequest
    if (!operations?.members) {
      return Promise.reject(new Error('Member information is not connected yet.'))
    }

    const request = operations.members(workspaceId).then(items => {
      memberResults.current.set(workspaceId, items)
      return items
    }).catch(error => {
      memberRequests.current.delete(workspaceId)
      throw error
    })
    memberRequests.current.set(workspaceId, request)
    return request
  }, [operations?.members])

  const invalidateWorkspaceMembers = useCallback((workspaceId: number) => {
    memberRequests.current.delete(workspaceId)
    memberResults.current.delete(workspaceId)
  }, [])

  const handleWorkspaceDeleted = useCallback(() => {
    setSelected(null)
    setState(previous => previous.kind === 'ready' ? { kind: 'ready', items: previous.items.filter(item => item.id !== selected?.id) } : previous)
    invalidateWorkspaceList()
    if (list) setAttempt(value => value + 1)
  }, [list, selected])

  const memberLoader = operations?.members ? loadWorkspaceMembers : undefined

  useEffect(() => {
    if (!list) { setState({ kind: 'unavailable' }); return }
    let active = true
    setRefreshError(false)
    setState(previous => previous.kind === 'ready' ? previous : { kind: 'loading' })
    list().then(items => {
      if (active) setState({ kind: 'ready', items })
    }).catch(() => {
      if (active) {
        setRefreshError(true)
        setState(previous => previous.kind === 'ready' ? previous : { kind: 'error', message: 'Could not load your workspaces.' })
      }
    })
    return () => { active = false }
  }, [list, attempt])

  function closeDialog() {
    if (saving) return
    dialog.current?.close()
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = name.trim()
    if (trimmed.length < 2 || trimmed.length > 100) {
      setError('Enter a workspace name between 2 and 100 characters.')
      return
    }
    if (!create) { setError('Workspace creation is not connected yet.'); return }
    setSaving(true)
    setError('')
    try {
      const item = await create(trimmed)
      invalidateWorkspaceList()
      setState(previous => ({
        kind: 'ready',
        items: [item, ...(previous.kind === 'ready' ? previous.items.filter(entry => entry.id !== item.id) : [])],
      }))
      setSearch('')
      if (list) setAttempt(value => value + 1)
      
      dialog.current?.close()
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not create the workspace. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return <AppShell user={user} onLogout={onLogout} page="workspaces">
    <AnimatePresence initial={false} mode="wait">
    <motion.div key={selected ? 'detail-' + selected.id : 'overview'}
      initial={reducedMotion ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }} exit={reducedMotion ? undefined : { opacity: 0, y: -4 }}
      transition={{ duration: reducedMotion ? 0 : .2 }}>
    {selected ? <WorkspaceDetails
      workspace={selected}
      currentUserId={user.id}
      initialMembers={memberResults.current.get(selected.id)}
      loadMembers={memberLoader}
      onAddMember={operations?.addMember}
      onRemoveMember={operations?.removeMember}
      onDeleteWorkspace={operations?.deleteWorkspace}
      onMembersChanged={invalidateWorkspaceMembers}
      onWorkspaceDeleted={handleWorkspaceDeleted}
      onBack={() => setSelected(null)}
    /> : <>
    <motion.section className="dashboard-welcome workspace-heading" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .3 }}>
      <div>
        <div className="login-eyebrow"><span/> WORKSPACES</div>
        <h1>Your <em>Workspaces</em></h1>
        <p>Manage your workspaces, collaborate with your team, and get things done.</p>
      </div>
      <button className="workspace-primary" type="button" onClick={() => dialog.current?.showModal()}><AppIcon name="plus"/> Create workspace</button>
    </motion.section>

    
    <section className="workspace-browser" aria-label="Workspace list" aria-busy={state.kind === 'loading'}>
      <label className="workspace-search">
        <span className="sr-only">Search workspaces</span>
        <input type="search" placeholder="Search workspaces…" value={search} onChange={event => setSearch(event.target.value)}/>
      </label>
      {refreshError && state.kind === 'ready' && <div className="workspace-refresh-error" role="alert">
        <span>Could not refresh workspaces. Showing the last available list.</span>
        <button className="workspace-secondary" onClick={() => setAttempt(value => value + 1)}>Try again</button>
      </div>}
      <AnimatePresence initial={false} mode="wait">
      <motion.div key={state.kind} initial={reducedMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }} exit={reducedMotion ? undefined : { opacity: 0 }}
        transition={{ duration: reducedMotion ? 0 : .16 }}>
      {state.kind === 'loading' && <div className="dashboard-panel workspace-message"><TeamFlowLoader label="Loading workspaces..."/></div>}
      {state.kind === 'unavailable' && <div className="dashboard-panel workspace-message" role="status">
        <span className="dashboard-icon"><AppIcon name="layers"/></span>
        <h2>Workspace list unavailable</h2>
        <p>The current API does not provide a workspace listing endpoint.</p>
      </div>}
      {state.kind === 'error' && <div className="dashboard-panel workspace-message" role="alert">
        <h2>Unable to load workspaces</h2><p>{state.message}</p>
        <button className="workspace-secondary" onClick={() => setAttempt(value => value + 1)}>Try again</button>
      </div>}
      {state.kind === 'ready' && (state.items.length === 0
        ? <div className="dashboard-panel workspace-message workspace-empty">
            <span className="workspace-card-icon"><AppIcon name="layers"/></span>
            <h2>No workspaces yet</h2><p>Create a workspace to begin collaborating with your team.</p>
          </div>
        : state.items.some(item => item.name.toLowerCase().includes(search.trim().toLowerCase()))
          ? <div className="workspace-grid">{state.items.filter(item => item.name.toLowerCase().includes(search.trim().toLowerCase())).map((item, index) =>
              <WorkspaceCard key={item.id} index={index} item={item} user={user} loadMembers={memberLoader}
                onOpen={() => { if (operations?.open) operations.open(item.id); else setSelected(item) }}/>)}</div>
          : <p className="workspace-message">No workspaces match your search.</p>)}
      </motion.div>
      </AnimatePresence>
    </section>

    <section className="workspace-invite">
      <span className="workspace-card-icon"><AppIcon name="layers"/></span>
      <div><h2>Need another workspace?</h2>
        <p>Create a workspace to organize your team and projects.</p>
        <button className="workspace-primary" type="button" onClick={() => dialog.current?.showModal()}><AppIcon name="plus"/> Create workspace</button>
      </div>
    </section>
    <dialog ref={dialog} className="workspace-dialog" aria-labelledby="create-workspace-title"
      onClose={() => { setName(''); setError('') }} onCancel={event => { if (saving) event.preventDefault() }}>
      <form onSubmit={submit}>
        <h2 id="create-workspace-title">Create workspace</h2>
        <p>Choose a name for your team’s workspace.</p>
        <label htmlFor="workspace-name">Workspace name</label>
        <input id="workspace-name" value={name} onChange={event => { setName(event.target.value); setError('') }}
          minLength={2} maxLength={100} required aria-invalid={Boolean(error)} aria-describedby={error ? 'workspace-error' : undefined}/>
        {error && <p id="workspace-error" role="alert">{error}</p>}
        {!create && <p className="workspace-note">Workspace creation is not connected yet.</p>}
        <div className="workspace-dialog-actions">
          <button className="workspace-secondary" type="button" onClick={closeDialog} disabled={saving}>Cancel</button>
          <button className="workspace-primary" type="submit" disabled={!create || saving}>{saving ? 'Creating…' : 'Create workspace'}</button>
        </div>
      </form>
    </dialog>
    </>}
    </motion.div>
    </AnimatePresence>
  </AppShell>
}
