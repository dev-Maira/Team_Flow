import { useEffect, useRef, useState, type FormEvent } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { AppIcon, AppShell, type AppUser } from './AppShell'
import { TeamFlowLoader } from './TeamFlowLoader'
import { listWorkspaces, type Task, type TaskStatus, loadTasks, saveTask, changeTaskStatus, deleteTask } from './teamflowData'
import type { Workspace } from './WorkspacesPage'
import type { WorkspaceMember } from './WorkspaceDetails'
import './tasks.css'

const statuses: { value: TaskStatus; label: string }[] = [
  { value: 'todo', label: 'To Do' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'completed', label: 'Completed' },
]
type Dialog = { kind: 'create' } | { kind: 'edit' | 'delete'; task: Task }

// Compare calendar days in local time without daylight-saving hour differences.
function localDayNumber(date: Date) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000
}

function useLocalDay() {
  const [day, setDay] = useState(() => localDayNumber(new Date()))
  useEffect(() => {
    let timer: number
    function syncDay() {
      const now = new Date()
      setDay(localDayNumber(now))
      window.clearTimeout(timer)
      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
      timer = window.setTimeout(syncDay, Math.max(1, midnight.getTime() - now.getTime() + 50))
    }
    syncDay()
    window.addEventListener('focus', syncDay)
    document.addEventListener('visibilitychange', syncDay)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('focus', syncDay)
      document.removeEventListener('visibilitychange', syncDay)
    }
  }, [])
  return day
}

function TaskDeadline({ date, status, today, reduced }: {
  date: string; status: TaskStatus; today: number; reduced: boolean | null
}) {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  if (!parts) return null
  const [, year, month, day] = parts.map(Number)
  const localDate = new Date(year, month - 1, day)
  if (localDate.getFullYear() !== year || localDate.getMonth() !== month - 1 || localDate.getDate() !== day) return null
  const days = localDayNumber(localDate) - today
  const urgency = status === 'completed' ? 'completed' : days < 0 ? 'overdue' : days === 0 ? 'today' : days === 1 ? 'tomorrow' : 'upcoming'
  const label = urgency === 'overdue' ? 'OVERDUE' : urgency === 'today' ? 'DUE TODAY'
    : urgency === 'tomorrow' ? 'DUE TOMORROW' : urgency === 'completed' ? 'DEADLINE' : 'UPCOMING DEADLINE'
  const formatted = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(localDate)
  return <motion.div className={'task-deadline task-deadline--' + urgency}
    initial={reduced ? false : { opacity: .8 }} animate={{ opacity: 1 }} transition={{ duration: reduced ? 0 : .2 }}>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {urgency === 'overdue' ? <><path d="M12 3 2 20h20L12 3Z"/><path d="M12 9v4m0 4h.01"/></>
        : urgency === 'today' || urgency === 'tomorrow' ? <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>
        : <><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/></>}
    </svg>
    <div><strong>{label}</strong><time dateTime={date}>{formatted}</time>
      {urgency === 'overdue' && <small>{-days} {-days === 1 ? 'day' : 'days'} overdue</small>}
      {urgency === 'today' && <small>Complete this task today.</small>}
    </div>
  </motion.div>
}

function TaskDescription({ description }: { description: string }) {
  const [expanded, setExpanded] = useState(false)
  const canExpand = description.length > 100 || description.split('\n').length > 2
  return <div className="task-description">
    <p className={canExpand && !expanded ? 'task-description-preview' : undefined}>{description}</p>
    {canExpand && <button type="button" aria-expanded={expanded} onClick={() => setExpanded(value => !value)}>
      {expanded ? 'Show less' : 'Read full description'}
    </button>}
  </div>
}

function assigneeLabel(task: Task, members: WorkspaceMember[], userId: number) {
  if (task.assigned_to_id === null) return 'Unassigned'
  const member = members.find(item => item.id === task.assigned_to_id)
  if (member?.user_id === userId) return 'Assigned to You'
  const name = member?.name || task.assignee_name
  return name ? 'Assigned to ' + name : 'Assigned'
}
export function TasksPage({ user, onLogout, loadMembers }: {
  user: AppUser; onLogout: () => void; loadMembers: (id: number) => Promise<WorkspaceMember[]>
}) {
  const reduced = useReducedMotion()
  const today = useLocalDay()
  const [workspaces, setWorkspaces] = useState<Workspace[] | null>(null)
  const [workspaceId, setWorkspaceId] = useState<number | null>(null)
  const [members, setMembers] = useState<WorkspaceMember[] | null>(null)
  const [tasks, setTasks] = useState<Task[] | null>(null)
  const [listError, setListError] = useState('')
  const [dataError, setDataError] = useState('')
  const [actionError, setActionError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [revision, setRevision] = useState(0)
  const [statusFilter, setStatusFilter] = useState('all')
  const [assigneeFilter, setAssigneeFilter] = useState(() => new URLSearchParams(window.location.search).get('assigned') === 'me' ? 'me' : 'all')
  const [modal, setModal] = useState<Dialog | null>(null)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [assignee, setAssignee] = useState('')
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    let active = true
    setListError('')
    listWorkspaces().then(items => {
      if (!active) return
      setWorkspaces(items)
      const requested = Number(new URLSearchParams(window.location.search).get('workspace'))
      setWorkspaceId(current => items.some(item => item.id === current) ? current
        : items.find(item => item.id === requested)?.id ?? items[0]?.id ?? null)
    }).catch(() => { if (active) setListError('Could not load workspaces.') })
    return () => { active = false }
  }, [attempt])

  useEffect(() => {
    if (workspaceId === null) return
    let active = true
    setDataError('')
    Promise.all([loadTasks(workspaceId), loadMembers(workspaceId)]).then(([items, team]) => {
      if (active) { setTasks(items); setMembers(team) }
    }).catch(() => { if (active) setDataError('Could not load tasks or workspace members.') })
    return () => { active = false }
  }, [workspaceId, loadMembers, revision])

  useEffect(() => {
    if (modal && dialog.current && !dialog.current.open) dialog.current.showModal()
  }, [modal])

  const isAdmin = members?.some(member => member.user_id === user.id && member.role.toUpperCase() === 'ADMIN') ?? false
  const canChangeTaskStatus = (task: Task) => isAdmin || (
    task.assigned_to_id !== null &&
    members?.some(member => member.id === task.assigned_to_id && member.user_id === user.id) === true
  )
  const visible = (tasks ?? []).filter(task =>
    (statusFilter === 'all' || task.status === statusFilter) &&
    (assigneeFilter === 'all' || (assigneeFilter === 'me'
      ? members?.some(member => member.id === task.assigned_to_id && member.user_id === user.id) === true
      : assigneeFilter === 'unassigned' ? task.assigned_to_id === null : String(task.assigned_to_id) === assigneeFilter)))

  function changeAssigneeFilter(value: string) {
    setAssigneeFilter(value)
    const url = new URL(window.location.href)
    if (value === 'me') url.searchParams.set('assigned', 'me')
    else url.searchParams.delete('assigned')
    window.history.replaceState(null, '', url.pathname + url.search)
  }

  function selectWorkspace(id: number) {
    setWorkspaceId(id); setTasks(null); setMembers(null); setDataError(''); setActionError('')
    setStatusFilter('all')
    if (assigneeFilter !== 'me') setAssigneeFilter('all')
    window.history.replaceState(null, '', '/tasks?workspace=' + id + (assigneeFilter === 'me' ? '&assigned=me' : ''))
  }
  function openModal(next: Dialog) {
    setTitle(next.kind === 'edit' ? next.task.title : '')
    setDescription(next.kind === 'edit' ? next.task.description ?? '' : '')
    setDueDate(next.kind === 'edit' ? next.task.due_date ?? '' : '')
    setAssignee(next.kind === 'edit' && next.task.assigned_to_id !== null ? String(next.task.assigned_to_id) : '')
    setActionError(''); setModal(next)
  }
  useEffect(() => {
    if (!isAdmin || !tasks || workspaceId === null) return
    const url = new URL(window.location.href)
    const editId = Number(url.searchParams.get('edit'))
    const task = tasks.find(item => item.id === editId && item.workspace_id === workspaceId)
    if (!task) return
    setTitle(task.title)
    setDescription(task.description ?? '')
    setDueDate(task.due_date ?? '')
    setAssignee(task.assigned_to_id === null ? '' : String(task.assigned_to_id))
    setActionError('')
    setModal({ kind: 'edit', task })
    url.searchParams.delete('edit')
    window.history.replaceState(null, '', url.pathname + url.search)
  }, [isAdmin, tasks, workspaceId])

  function closeModal() { if (!busyRef.current) dialog.current?.close() }
  async function runAction(operation: () => Promise<unknown>, close = false) {
    if (busyRef.current) return
    busyRef.current = true; setBusy(true); setActionError('')
    try {
      await operation()
      if (close) dialog.current?.close()
      setRevision(n => n + 1)
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Could not complete the action.')
    } finally { busyRef.current = false; setBusy(false) }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!modal || workspaceId === null) return
    if (modal.kind === 'delete') {
      void runAction(() => deleteTask(workspaceId, modal.task.id), true)
    } else if (title.trim()) {
      void runAction(() => saveTask(workspaceId, {
        title: title.trim(), assigned_to_id: assignee ? Number(assignee) : null, due_date: dueDate || null,
        ...(modal.kind === 'edit' && description === (modal.task.description ?? '')
          ? { description: modal.task.description } : description.trim() ? { description: description.trim() } : { description: null }),
      }, modal.kind === 'edit' ? modal.task.id : undefined), true)
    }
  }

  return <AppShell user={user} onLogout={onLogout} page="tasks">
    <section className="dashboard-welcome tasks-heading">
      <div><div className="login-eyebrow"><span/> TASK MANAGEMENT</div>
        <h1>Workspace <em>Tasks</em></h1><p>Organize assignments and track your team’s progress.</p></div>
      {isAdmin && <button className="workspace-primary" type="button" onClick={() => openModal({ kind: 'create' })}><AppIcon name="plus"/> Create task</button>}
    </section>
    {listError ? <section className="dashboard-panel" role="alert"><p>{listError}</p>
      <button className="workspace-secondary" onClick={() => setAttempt(n => n + 1)}>Try again</button></section>
      : !workspaces ? <section className="dashboard-panel"><TeamFlowLoader label="Loading workspaces..."/></section>
      : workspaces.length === 0 ? <section className="dashboard-panel tasks-empty"><h2>No workspaces yet</h2>
        <p>Create a workspace to start managing tasks.</p><a className="workspace-secondary" href="/workspaces">Go to workspaces</a></section>
      : <>
        <div className="dashboard-panel tasks-filters">
          <label>Workspace<select value={workspaceId ?? ''} onChange={event => selectWorkspace(Number(event.target.value))} disabled={busy}>
            {workspaces.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select></label>
          <label>Status<select value={statusFilter} onChange={event => setStatusFilter(event.target.value)}>
            <option value="all">All statuses</option>{statuses.map(status => <option key={status.value} value={status.value}>{status.label}</option>)}
          </select></label>
          <label>Assignee<select value={assigneeFilter} onChange={event => changeAssigneeFilter(event.target.value)}>
            <option value="all">All assignees</option><option value="me">Assigned to me</option><option value="unassigned">Unassigned</option>
            {members?.filter(member => member.user_id !== user.id).map(member => <option key={member.id} value={member.id}>{member.name}</option>)}
          </select></label>
        </div>
        {actionError && !modal && <p className="workspace-feedback error" role="alert">{actionError}</p>}
        {dataError ? <section className="dashboard-panel tasks-empty" role="alert"><h2>Tasks unavailable</h2><p>{dataError}</p>
          <button className="workspace-secondary" onClick={() => setRevision(n => n + 1)}>Try again</button></section>
          : !tasks || !members ? <section className="dashboard-panel"><TeamFlowLoader label="Loading tasks..."/></section>
          : visible.length === 0 ? <section className="dashboard-panel tasks-empty"><h2>{tasks.length ? 'No matching tasks' : 'No tasks yet'}</h2>
            <p>{tasks.length ? 'Try changing your filters.' : 'Tasks for this workspace will appear here.'}</p>
            {tasks.length > 0 && <button className="workspace-secondary" onClick={() => { setStatusFilter('all'); changeAssigneeFilter('all') }}>Clear filters</button>}
          </section>
          : <div className="tasks-grid">{visible.map((task, index) =>
            <motion.article className="dashboard-panel task-card" key={task.id}
              initial={reduced ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
              whileHover={reduced ? undefined : { y: -3 }}
              transition={{ duration: .22, delay: reduced ? 0 : Math.min(index, 5) * .025 }}>
              <span className={'task-status task-status--' + task.status}>{statuses.find(s => s.value === task.status)?.label ?? task.status}</span>
              <h2><a className="task-card-link" href={'/tasks/' + task.workspace_id + '/' + task.id}>{task.title}</a></h2>
              {task.due_date && <TaskDeadline date={task.due_date} status={task.status} today={today} reduced={reduced}/> }
              {task.description?.trim() && <TaskDescription key={task.description} description={task.description}/> }
              <p>{assigneeLabel(task, members, user.id)}</p>
              <p className="task-date">Created {new Date(task.created_at).toLocaleDateString()}{task.created_by_name ? ' by ' + task.created_by_name : ''}</p>
              {canChangeTaskStatus(task) && <label className="task-status-select">Change status<select aria-label={'Change status for ' + task.title} value={task.status} disabled={busy}
                onChange={event => { const status = event.target.value as TaskStatus; void runAction(() => changeTaskStatus(task.workspace_id, task.id, status)) }}>
                {statuses.map(status => <option key={status.value} value={status.value}>{status.label}</option>)}
              </select></label>}
              {isAdmin && <div className="task-actions">
                <button className="workspace-secondary" aria-label={'Edit ' + task.title} disabled={busy} onClick={() => openModal({ kind: 'edit', task })}>Edit</button>
                <button className="workspace-remove" aria-label={'Delete ' + task.title} disabled={busy} onClick={() => openModal({ kind: 'delete', task })}>Delete</button>
              </div>}
            </motion.article>)}</div>}
      </>}
    <dialog ref={dialog} className="workspace-dialog" aria-labelledby="task-dialog-title"
      onCancel={event => { if (busyRef.current) event.preventDefault() }}
      onClose={() => { setModal(null); setActionError('') }}>
      {modal && <form onSubmit={submit}>
        <h2 id="task-dialog-title">{modal.kind === 'create' ? 'Create task' : modal.kind === 'edit' ? 'Edit task' : 'Delete task?'}</h2>
        {modal.kind === 'delete' ? <p>Permanently delete “{modal.task.title}”?</p> : <>
          <label htmlFor="task-title">Task title</label>
          <input id="task-title" value={title} required onChange={event => setTitle(event.target.value)} disabled={busy}/>
          <label htmlFor="task-description">Description (optional)</label>
          <textarea id="task-description" rows={4} value={description} onChange={event => setDescription(event.target.value)} disabled={busy}/>
          <label htmlFor="task-deadline">Deadline (optional)</label>
          <div className="task-deadline-input">
            <input id="task-deadline" type="date" value={dueDate} onChange={event => setDueDate(event.target.value)} disabled={busy}/>
            {dueDate && <button type="button" className="workspace-secondary" onClick={() => setDueDate('')} disabled={busy}>Clear</button>}
          </div>
          <label htmlFor="task-assignee">Assignee</label>
          <select id="task-assignee" value={assignee} onChange={event => setAssignee(event.target.value)} disabled={busy}>
            <option value="">Unassigned</option>{members?.map(member => <option key={member.id} value={member.id}>{member.name}</option>)}
          </select>
        </>}
        {actionError && <p role="alert">{actionError}</p>}
        <div className="workspace-dialog-actions">
          <button type="button" className="workspace-secondary" disabled={busy} onClick={closeModal}>Cancel</button>
          <button type="submit" className={modal.kind === 'delete' ? 'workspace-remove' : 'workspace-primary'} disabled={busy}>
            {busy ? 'Working…' : modal.kind === 'delete' ? 'Delete task' : 'Save task'}
          </button>
        </div>
      </form>}
    </dialog>
  </AppShell>
}
