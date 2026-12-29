import { useEffect, useState } from 'react'
import { AppIcon } from './AppShell'
import { TeamFlowLoader } from './TeamFlowLoader'
import { getDashboardSummary, type DashboardSummary } from './teamflowData'
import './dashboard-stats.css'

const statusNames: Record<string, string> = {
  TODO: 'To do', IN_PROGRESS: 'In progress', COMPLETED: 'Completed',
}

function statusLabel(status: string) {
  return statusNames[status] ?? status.replace(/_/g, ' ').toLowerCase().replace(/^./, c => c.toUpperCase())
}

function seriesClass(status: string, index: number) {
  const colors: Record<string, number> = { TODO: 0, IN_PROGRESS: 1, COMPLETED: 2 }
  return 'dashboard-series-' + (colors[status] ?? index % 3)
}

function TaskIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="4" y="3" width="16" height="18" rx="3"/><path d="m8 12 3 3 5-6"/>
  </svg>
}

export function DashboardStats() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    getDashboardSummary().then(data => { if (active) setSummary(data) })
      .catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [attempt])

  function retry() {
    setFailed(false)
    setSummary(null)
    setAttempt(n => n + 1)
  }

  if (failed) return <section className="dashboard-panel dashboard-state" role="alert">
    <div className="dashboard-icon violet"><AppIcon name="grid"/></div>
    <h2>Overview unavailable</h2>
    <p>We couldn’t load your dashboard statistics. Please try again.</p>
    <button className="dashboard-retry" type="button" onClick={retry}>Try again</button>
  </section>
  if (!summary) return <section className="dashboard-panel dashboard-state">
    <TeamFlowLoader label="Loading dashboard..."/>
  </section>

  const statuses = Object.entries(summary.tasks_by_status)
  const completed = summary.tasks_by_status.COMPLETED ?? 0
  const completion = summary.total_tasks > 0 ? Math.round(completed / summary.total_tasks * 100) : 0
  return <>
    <section className="dashboard-summary" aria-label="Dashboard statistics">
      <div className="dashboard-metrics">
        <article className="dashboard-panel dashboard-metric">
          <span className="dashboard-icon"><AppIcon name="layers"/></span>
          <h2>Workspaces</h2><strong>{summary.total_workspaces}</strong>
          <a className="dashboard-workspace-link" href="/workspaces">Browse workspaces →</a>
        </article>
        <a className="dashboard-panel dashboard-metric dashboard-metric--link" href="/tasks?assigned=me">
          <span className="dashboard-icon dashboard-icon-blue"><TaskIcon/></span>
          <h2>My Assigned Tasks</h2>
          <strong>{typeof summary.my_assigned_tasks === 'number' ? summary.my_assigned_tasks : '—'}</strong>
          <p>{typeof summary.my_assigned_tasks === 'number' ? 'View your assigned tasks →' : 'Personal count unavailable'}</p>
        </a>
        <article className="dashboard-panel dashboard-metric">
          <span className="dashboard-icon violet"><AppIcon name="user"/></span>
          <h2>Team members</h2><strong>{summary.total_team_members}</strong><p>Across your workspaces</p>
        </article>
      </div>
      <section className="dashboard-panel dashboard-task-stats" aria-labelledby="task-progress-title">
        <div className="dashboard-chart-heading">
          <div><div className="dashboard-chart-kicker">TASK ACTIVITY</div><h2 id="task-progress-title">Task progress</h2></div>
          {summary.total_tasks > 0 && <span className="dashboard-completion">Completion: {completion}%</span>}
        </div>
        {summary.total_tasks === 0 || statuses.length === 0
          ? <div className="dashboard-chart-empty"><TaskIcon/><div><strong>No task activity yet</strong><p>Task progress will appear here when your workspaces have tasks.</p></div></div>
          : <>
            <p className="dashboard-distribution-label">Across all your workspaces · {summary.total_tasks} team tasks</p>
            <div className="dashboard-progress-bar" aria-hidden="true">
              {statuses.filter(([, count]) => count > 0).map(([status, count], index) =>
                <span key={status} className={seriesClass(status, index)} style={{ flex: count }}/>)}
            </div>
            <ul className="dashboard-status-list">{statuses.map(([status, count], index) =>
              <li key={status}>
                <span className={'dashboard-series-dot ' + seriesClass(status, index)} aria-hidden="true"/>
                <span>{statusLabel(status)}</span><strong>{count}</strong>
                <small>{Math.round(count / summary.total_tasks * 100)}%</small>
              </li>)}</ul>
          </>}
      </section>
    </section>
  </>
}
