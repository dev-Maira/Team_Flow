import { TeamFlowLoader } from './TeamFlowLoader'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { AppIcon } from './AppShell'
import { UserAvatar } from './Avatar'
import type { Workspace } from './WorkspacesPage'

export type WorkspaceMember = {
  id: number; user_id: number; workspace_id: number; name: string; email: string
  role: string; status: string; created_at: string
}

export type WorkspaceDetailsProps = {
  workspace: Workspace
  currentUserId: number
  initialMembers?: WorkspaceMember[]
  loadMembers?: (id: number) => Promise<WorkspaceMember[]>
  onBack: () => void
  onAddMember?: (workspaceId: number, email: string) => Promise<void>
  onRemoveMember?: (workspaceId: number, userId: number) => Promise<void>
  onDeleteWorkspace?: (workspaceId: number) => Promise<void>
  onMembersChanged?: (workspaceId: number) => void
  onWorkspaceDeleted?: () => void
}

type Confirmation = { kind: 'remove'; member: WorkspaceMember } | { kind: 'delete' }
type Feedback = { kind: 'success' | 'error'; text: string }

function errorText(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback
}

export function WorkspaceDetails({
  workspace, currentUserId, initialMembers, loadMembers, onBack, onAddMember,
  onRemoveMember, onDeleteWorkspace, onMembersChanged, onWorkspaceDeleted,
}: WorkspaceDetailsProps) {
  const [members, setMembers] = useState<WorkspaceMember[] | null>(initialMembers ?? null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null)
  const [deleted, setDeleted] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    if (!loadMembers || deleted) return
    if (attempt === 0 && initialMembers) return
    let active = true
    setMembers(null)
    setFailed(false)
    loadMembers(workspace.id).then(items => { if (active) setMembers(items) })
      .catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [workspace.id, loadMembers, attempt, deleted, initialMembers])

  async function addMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!onAddMember || busyRef.current) return
    const address = email.trim()
    if (!address) return
    busyRef.current = true
    setBusy(true)
    setFeedback(null)
    let succeeded = false
    try {
      await onAddMember(workspace.id, address)
      succeeded = true
    } catch (error) {
      setFeedback({ kind: 'error', text: errorText(error, 'Could not add the member.') })
    } finally {
      busyRef.current = false
      setBusy(false)
    }
    if (!succeeded) return

    setEmail('')
    setFeedback({ kind: 'success', text: 'Member added successfully.' })
    onMembersChanged?.(workspace.id)
    setMembers(null)
    setFailed(false)
    setAttempt(n => n + 1)
  }

  function ask(next: Confirmation) {
    setConfirmation(next)
    setFeedback(null)
  }

  useEffect(() => {
    if (confirmation && dialog.current && !dialog.current.open) {
      dialog.current.showModal()
      dialog.current.querySelector('button')?.focus()
    }
  }, [confirmation])

  async function confirmAction() {
    if (!confirmation || busyRef.current) return
    const action = confirmation
    let operation: (() => Promise<void>) | undefined
    if (action.kind === 'remove') {
      if (!onRemoveMember) return
      operation = () => onRemoveMember(workspace.id, action.member.user_id)
    } else {
      if (!onDeleteWorkspace) return
      operation = () => onDeleteWorkspace(workspace.id)
    }
    busyRef.current = true
    setBusy(true)
    setFeedback(null)
    let succeeded = false
    try {
      await operation()
      succeeded = true
    } catch (error) {
      setFeedback({ kind: 'error', text: errorText(error, 'Could not complete the action. Please try again.') })
    } finally {
      busyRef.current = false
      setBusy(false)
    }
    if (!succeeded) return

    if (action.kind === 'remove') {
      setFeedback({ kind: 'success', text: 'Member removed successfully.' })
      onMembersChanged?.(workspace.id)
      setMembers(null)
      setFailed(false)
      setAttempt(n => n + 1)
      dialog.current?.close()
    } else {
      setDeleted(true)
      setFeedback({ kind: 'success', text: 'Workspace deleted successfully.' })
      dialog.current?.close()
      onWorkspaceDeleted?.()
    }
  }

  const isAdmin = members?.some(member =>
    member.user_id === currentUserId && member.role.toUpperCase() === 'ADMIN',
  ) ?? false
  const feedbackMessage = feedback && <p className={'workspace-feedback ' + feedback.kind}
    role={feedback.kind === 'error' ? 'alert' : 'status'}>{feedback.text}</p>

  return <div className="workspace-detail">
    <button type="button" className="workspace-back" onClick={onBack}>← All workspaces</button>
    {deleted ? <div className="dashboard-panel workspace-message">{feedbackMessage}
      <button type="button" className="workspace-secondary" onClick={onBack}>Return to workspaces</button>
    </div> : <>
      <section className="dashboard-welcome workspace-detail-heading">
        <div className="workspace-detail-heading-copy">
          <div className="login-eyebrow"><span/> WORKSPACE OVERVIEW</div>
          <h1>{workspace.name}</h1>
          <p>Created {new Date(workspace.created_at).toLocaleDateString()}</p>
        </div>
        <a className="workspace-secondary" href={'/tasks?workspace=' + workspace.id}>View workspace tasks →</a>
      </section>
      {!confirmation && feedbackMessage}
      <section className="dashboard-panel workspace-members">
        <div className="dashboard-panel-title"><span className="dashboard-icon"><AppIcon name="user"/></span><h2>Team Members</h2></div>
        {!loadMembers && <p>Member information is not connected yet.</p>}
        {loadMembers && !members && !failed && <TeamFlowLoader label="Loading members..."/>}
        {failed && <div role="alert"><p>Could not load members.</p><button className="workspace-secondary" onClick={() => setAttempt(n => n + 1)}>Try again</button></div>}
        {members && !isAdmin && <p className="workspace-view-note">Workspace members can view this team. Management is available to workspace admins.</p>}
        {members && <><p>{members.length} {members.length === 1 ? 'member' : 'members'}</p>
          <ul className="workspace-member-list">{members.map(member => <li key={member.id}>
            <UserAvatar userId={member.user_id} name={member.name} className="workspace-member-avatar"/>
            <span className="workspace-member-info"><strong>{member.name}</strong><small>{member.email}</small></span>
            <span className="workspace-badge">{member.role.toUpperCase()}</span>
            {isAdmin && onRemoveMember && <button className="workspace-remove" type="button" disabled={busy}
              aria-label={'Remove ' + member.name} onClick={() => ask({ kind: 'remove', member })}>Remove member</button>}
          </li>)}</ul>
        </>}
        {isAdmin && onAddMember && <form className="workspace-add-form" onSubmit={addMember}>
          <h3>Manage Your Team</h3>
          <p>Add a member by their TeamFlow email address.</p>
          <label htmlFor="member-email">Member email</label>
          <div className="workspace-add-row">
            <input id="member-email" type="email" placeholder="name@example.com" value={email}
              onChange={event => setEmail(event.target.value)} required disabled={busy}/>
            <button className="workspace-primary" type="submit" disabled={busy}>{busy && !confirmation ? 'Working…' : 'Add member'}</button>
          </div>
        </form>}
      </section>
      {isAdmin && onDeleteWorkspace && <section className="dashboard-panel workspace-danger">
        <h2>Danger Zone</h2><p>Deleting this workspace is permanent.</p>
        <button className="workspace-remove" type="button" disabled={busy} onClick={() => ask({ kind: 'delete' })}>Delete workspace</button>
      </section>}
    </>}
    <dialog ref={dialog} className="workspace-dialog" aria-labelledby="workspace-confirm-title" aria-describedby="workspace-confirm-description"
      onCancel={event => { if (busy) event.preventDefault() }} onClose={() => setConfirmation(null)}>
      {confirmation && <div className="workspace-confirm-content">
        <h2 id="workspace-confirm-title">{confirmation.kind === 'remove' ? 'Remove member?' : 'Delete workspace?'}</h2>
        <p id="workspace-confirm-description">{confirmation.kind === 'remove'
          ? 'Remove ' + confirmation.member.name + ' from this workspace?'
          : 'Permanently delete ' + workspace.name + '?'}</p>
        {feedbackMessage}
        <div className="workspace-dialog-actions">
          <button type="button" className="workspace-secondary" disabled={busy} onClick={() => dialog.current?.close()}>Cancel</button>
          <button type="button" className="workspace-remove" disabled={busy} onClick={confirmAction}>
            {busy ? 'Working…' : confirmation.kind === 'remove' ? 'Remove member' : 'Delete workspace'}
          </button>
        </div>
      </div>}
    </dialog>
  </div>
}
