import { useEffect, useState } from 'react'
import { AppShell, type AppUser } from './AppShell'
import { TeamFlowLoader } from './TeamFlowLoader'
import { loadTasks, type Task } from './teamflowData'
import type { WorkspaceMember } from './WorkspaceDetails'
import './task-details-about.css'

const statusLabels = { todo: 'To Do', in_progress: 'In Progress', completed: 'Completed' }

function deadlineLabel(date: string | null) {
  if (!date) return 'No deadline'
  const local = new Date(date + 'T00:00:00')
  return Number.isNaN(local.getTime()) ? 'Unavailable' : local.toLocaleDateString(undefined, { dateStyle: 'long' })
}

export function TaskDetailsPage({ user, onLogout, workspaceId, taskId, loadMembers }: {
  user: AppUser; onLogout: () => void; workspaceId: number; taskId: number
  loadMembers: (id: number) => Promise<WorkspaceMember[]>
}) {
  const [task, setTask] = useState<Task | null>(null)
  const [members, setMembers] = useState<WorkspaceMember[] | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    setError('')
    setTask(null)
    setMembers(null)
    Promise.all([loadTasks(workspaceId), loadMembers(workspaceId)]).then(([tasks, team]) => {
      if (!active) return
      const found = tasks.find(item => item.id === taskId && item.workspace_id === workspaceId)
      if (!found) { setError('Task not found in this workspace.'); return }
      setTask(found)
      setMembers(team)
    }).catch(() => { if (active) setError('Could not load this task. Please try again.') })
    return () => { active = false }
  }, [workspaceId, taskId, loadMembers, attempt])

  const admin = members?.some(member => member.user_id === user.id && member.role.toUpperCase() === 'ADMIN')
  const assignee = members?.find(member => member.id === task?.assigned_to_id)
  const assigneeName = task?.assigned_to_id == null ? 'Unassigned'
    : assignee?.user_id === user.id ? 'You' : assignee?.name || task.assignee_name || 'Assigned'
  const back = '/tasks?workspace=' + workspaceId

  return <AppShell user={user} onLogout={onLogout} page="tasks">
    <div className="task-detail-nav"><a className="workspace-secondary" href={back}>← Back to tasks</a></div>
    {error ? <section className="dashboard-panel" role="alert"><p>{error}</p>
      <button className="workspace-secondary" onClick={() => setAttempt(n => n + 1)}>Try again</button></section>
      : !task || !members ? <section className="dashboard-panel"><TeamFlowLoader label="Loading task details..."/></section>
      : <article className="dashboard-panel task-detail-panel">
        <div className="login-eyebrow"><span/> TASK DETAILS</div>
        <h1>{task.title}</h1>
        <span className={'task-status task-status--' + task.status}>{statusLabels[task.status] ?? task.status}</span>
        <section className="task-detail-description"><h2>Description</h2>
          <p>{task.description?.trim() ? task.description : 'No description provided.'}</p>
        </section>
        <dl className="task-detail-meta">
          <div><dt>Assigned to</dt><dd>{assigneeName}</dd></div>
          <div><dt>Deadline</dt><dd>{deadlineLabel(task.due_date)}</dd></div>
          <div><dt>Workspace</dt><dd>{task.workspace_name}</dd></div>
          <div><dt>Created</dt><dd>{new Date(task.created_at).toLocaleString()}</dd></div>
          {task.created_by_name && <div><dt>Created by</dt><dd>{task.created_by_name}</dd></div>}
        </dl>
        {admin && <a className="workspace-primary" href={back + '&edit=' + task.id}>Edit task</a>}
      </article>}
  </AppShell>
}
