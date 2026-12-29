import { useEffect, useRef, useState, type FormEvent } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { AppIcon, AppShell, type AppUser } from './AppShell'
import { Avatar } from './Avatar'
import { avatarPresets, type AvatarId } from './avatarPresets'
import { getPreferences, savePreferences, getAvatar, saveAvatar, type Preferences } from './preferences'
import './account.css'

const themes: { id: Preferences['theme']; label: string; description: string }[] = [
  { id: 'navy', label: 'Deep Navy', description: 'Electric blue' },
  { id: 'midnight', label: 'Midnight', description: 'Violet dusk' },
  { id: 'aurora', label: 'Aurora', description: 'Cyan to violet' },
]

function NotificationSelect({ value, onChange }: {
  value: Preferences['notificationView']; onChange: (value: Preferences['notificationView']) => void
}) {
  const ref = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    function dismiss(event: PointerEvent) {
      if (ref.current?.open && !ref.current.contains(event.target as Node)) ref.current.open = false
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [])
  const options = [{ value: 'all', label: 'All Notifications' }, { value: 'unread', label: 'Unread Only' }] as const
  return <details className="account-select" ref={ref} onKeyDown={event => {
    if (event.key === 'Escape' && ref.current?.open) {
      ref.current.open = false
      ref.current.querySelector('summary')?.focus()
    }
  }}>
    <summary><AppIcon name="bell"/>{options.find(option => option.value === value)?.label}
      <span aria-hidden="true">⌄</span></summary>
    <div className="account-select-menu">
      {options.map(option => <button key={option.value} type="button" aria-pressed={value === option.value}
        onClick={() => { onChange(option.value); if (ref.current) { ref.current.open = false; ref.current.querySelector('summary')?.focus() } }}>
        {option.label}<span aria-hidden="true">{value === option.value ? '✓' : ''}</span>
      </button>)}
    </div>
  </details>
}

export function AccountPage({ user, onLogout }: { user: AppUser; onLogout: () => void }) {
  const reduced = useReducedMotion()
  const [saved, setSaved] = useState(getPreferences)
  const [draft, setDraft] = useState(saved)
  const [avatar, setAvatar] = useState<AvatarId | null>(() => getAvatar(user.id))
  const [feedback, setFeedback] = useState<{ error: boolean; text: string } | null>(null)
  const [avatarFeedback, setAvatarFeedback] = useState<{ error: boolean; text: string } | null>(null)
  const changed = draft.theme !== saved.theme || draft.notificationView !== saved.notificationView
  const created = user.created_at ? new Date(user.created_at) : null

  function chooseAvatar(id: AvatarId | null) {
    try {
      saveAvatar(user.id, id)
      setAvatar(id)
      setAvatarFeedback({ error: false, text: 'Avatar saved on this browser.' })
    } catch { setAvatarFeedback({ error: true, text: 'Could not save the avatar on this browser.' }) }
  }
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    try {
      savePreferences(draft)
      setSaved(draft)
      setFeedback({ error: false, text: 'Preferences saved on this browser.' })
    } catch { setFeedback({ error: true, text: 'Could not save browser preferences.' }) }
  }
  return <AppShell user={user} onLogout={onLogout} page="account">
    <section className="dashboard-welcome account-heading">
      <div className="login-eyebrow"><span/> PERSONAL SETTINGS</div>
      <h1>Account <em>Settings</em></h1><p>Manage your profile and workspace preferences.</p>
    </section>
    <motion.div className="account-grid" initial={reduced ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }} transition={{ duration: reduced ? 0 : .25 }}>
      <section className="dashboard-panel account-section account-profile">
        <div className="dashboard-panel-title"><span className="dashboard-icon"><AppIcon name="user"/></span><h2>Personal Information</h2></div>
        <div className="account-identity"><Avatar id={avatar} name={user.name} className="account-avatar-preview"/>
          <div><strong>{user.name || 'Account'}</strong><p>{user.email || 'Email unavailable'}</p></div></div>
        <dl className="account-fields"><div><dt>Name</dt><dd>{user.name || 'Unavailable'}</dd></div>
          <div><dt>Email</dt><dd>{user.email || 'Unavailable'}</dd></div>
          {created && !Number.isNaN(created.getTime()) && <div><dt>Account created</dt><dd>{created.toLocaleDateString()}</dd></div>}</dl>
        <fieldset className="account-avatar-fieldset"><legend>Choose an avatar</legend>
          <p className="account-note">Select a preset or keep your initials. Your choice is saved on this browser.</p>
          <div className="account-avatar-grid">
            <button type="button" className="avatar-option" aria-pressed={avatar === null} onClick={() => chooseAvatar(null)}>
              <Avatar id={null} name={user.name}/> <span>None</span>
            </button>
            {avatarPresets.map(preset => <button key={preset.id} type="button" className="avatar-option"
              aria-pressed={avatar === preset.id} onClick={() => chooseAvatar(preset.id)}>
              <Avatar id={preset.id}/> <span>{preset.name}</span>
            </button>)}
          </div>
        </fieldset>
        {avatarFeedback && <p className={avatarFeedback.error ? 'account-error' : 'account-success'}
          role={avatarFeedback.error ? 'alert' : 'status'}>{avatarFeedback.text}</p>}
      </section>
      <section className="dashboard-panel account-section account-preferences">
        <div className="dashboard-panel-title"><span className="dashboard-icon"><AppIcon name="grid"/></span><h2>Preferences</h2></div>
        <form className="account-form" onSubmit={save}>
          <fieldset className="account-theme-fieldset"><legend>Workspace appearance</legend>
            <div className="account-theme-grid">{themes.map(theme => <label className="theme-option" key={theme.id}>
              <input type="radio" name="theme" value={theme.id} checked={draft.theme === theme.id}
                onChange={() => { setDraft({ ...draft, theme: theme.id }); setFeedback(null) }}/>
              <span className={'theme-swatch theme-swatch--' + theme.id}/>
              <span><strong>{theme.label}</strong><small>{theme.description}</small></span>
              <span className="theme-check" aria-hidden="true">{draft.theme === theme.id ? '✓' : ''}</span>
            </label>)}</div>
          </fieldset>
          <div className="account-notification-field"><span>Default notification view</span>
            <NotificationSelect value={draft.notificationView} onChange={notificationView => { setDraft({ ...draft, notificationView }); setFeedback(null) }}/></div>
          <p className="account-note">Save preferences to apply them across this browser.</p>
          {feedback && <p className={feedback.error ? 'account-error' : 'account-success'} role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}
          <div className="account-actions">
            <button className="workspace-primary" type="submit" disabled={!changed}>Save preferences</button>
            <button className="workspace-secondary" type="button" disabled={!changed} onClick={() => { setDraft(saved); setFeedback(null) }}>Cancel</button>
          </div>
        </form>
      </section>

    </motion.div>
  </AppShell>
}
