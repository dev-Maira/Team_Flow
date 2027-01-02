import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { DashboardPage } from './DashboardPage'
import { WorkspacesPage } from './WorkspacesPage'
import { TasksPage } from './TasksPage'
import { NotificationsPage } from './NotificationsPage'
import { WebhooksPage } from './WebhooksPage'
import { AccountPage } from './AccountPage'
import { AboutPage } from './AboutPage'
import { TaskDetailsPage } from './TaskDetailsPage'
import { listWorkspaces } from './teamflowData'
import './login.css'

import { BrandMark as Mark } from './BrandMark'
import { TeamFlowLoader } from './TeamFlowLoader'
export { Mark }

export function WorkspaceArt() {
  return <svg className="workspace-art" viewBox="0 0 520 340" aria-hidden="true">
    <defs>
      <linearGradient id="art-face" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#77eff6"/><stop offset=".45" stopColor="#4188ed"/><stop offset="1" stopColor="#a76aff"/></linearGradient>
      <linearGradient id="art-panel" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#293e68"/><stop offset="1" stopColor="#14192f"/></linearGradient>
      <radialGradient id="art-glow"><stop stopColor="#586bff" stopOpacity=".45"/><stop offset="1" stopColor="#586bff" stopOpacity="0"/></radialGradient>
      <filter id="art-blur"><feGaussianBlur stdDeviation="12"/></filter>
    </defs>
    <ellipse cx="260" cy="180" rx="245" ry="152" fill="url(#art-glow)"/>
    <g fill="none" stroke="#687fb8" strokeOpacity=".25">
      <ellipse cx="260" cy="266" rx="178" ry="43"/><ellipse cx="260" cy="266" rx="135" ry="32"/>
      <path d="M45 266h430M260 213v107" strokeDasharray="4 6"/>
    </g>
    <ellipse cx="258" cy="259" rx="115" ry="17" fill="#557eff" opacity=".42" filter="url(#art-blur)"/>
    {[2, 1, 0].map(i => <g key={i} transform={'translate(0 ' + (i * 37) + ')'}>
      <path d="m260 48 143 72-143 73-143-73Z" fill="url(#art-panel)" stroke="url(#art-face)" strokeWidth="2"/>
      <path d="m117 120 143 73 143-73v12l-143 73-143-73Z" fill="url(#art-face)" opacity=".7"/>
      <path d="m145 119 115 58 115-58" stroke="#a9dfff" strokeOpacity=".34" fill="none"/>
    </g>)}
    <g transform="translate(260 119) rotate(45)">
      <rect x="-24" y="-24" width="48" height="48" rx="9" fill="url(#art-face)" opacity=".9"/>
      <path d="M-12 0h24M0-12v24" stroke="#e1faff" strokeWidth="2.5" strokeLinecap="round"/>
    </g>
    <g fill="#93f0fa"><circle cx="77" cy="123" r="3"/><circle cx="435" cy="178" r="3"/><circle cx="361" cy="41" r="2"/></g>
    <g stroke="#7b9bea" strokeOpacity=".5" strokeDasharray="4 5"><path d="m77 123 47 17M435 178l-41 19M361 41l-24 22"/></g>
  </svg>
}


export function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [checkingSession, setCheckingSession] = useState(true)
  const [error, setError] = useState('')
  const [user, setUser] = useState<{ id: number; name?: string; email?: string } | null>(null)
  useEffect(() => {
    const token = sessionStorage.getItem('teamflow.token')

    if (!token) {
      setCheckingSession(false)
      return
    }

    fetch(`${import.meta.env.VITE_API_URL || ''}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (response) => {
        if (!response.ok) throw new Error('Session expired')
        return response.json()
      })
      .then((data) => setUser(data))
      .catch(() => sessionStorage.removeItem('teamflow.token'))
      .finally(() => setCheckingSession(false))
  }, [])

  async function createWorkspace(name: string) {
    const token = sessionStorage.getItem('teamflow.token')

    if (!token) {
      throw new Error('Your session has expired. Please log in again.')
    }

    const response = await fetch(`${import.meta.env.VITE_API_URL || ''}/workspace/`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ name }),
    })

    const result = await response.json()

    if (!response.ok) {
      throw new Error(result.detail || 'Could not create workspace.')
    }

    return result
  }  

  async function loadWorkspaceMembers(workspaceId: number) {
  const token = sessionStorage.getItem('teamflow.token')

  if (!token) {
    throw new Error('Your session has expired.')
  }

  const response = await fetch(`${import.meta.env.VITE_API_URL || ''}/workspace/${workspaceId}/members`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })

  const result = await response.json()

  if (!response.ok) {
    throw new Error(result.detail || 'Could not load workspace members.')
  }

  return result
}

  async function addWorkspaceMember(workspaceId: number, email: string) {
    const token = sessionStorage.getItem('teamflow.token')
    if (!token) throw new Error('Your session has expired.')

    const response = await fetch(`${import.meta.env.VITE_API_URL || ''}/workspace/${workspaceId}/members`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ email }),
    })

    const result = await response.json()
    if (!response.ok) {
      throw new Error(result.detail || 'Could not add member.')
    }
  }

  async function removeWorkspaceMember(workspaceId: number, userId: number) {
    const token = sessionStorage.getItem('teamflow.token')
    if (!token) throw new Error('Your session has expired.')

    const response = await fetch(`${import.meta.env.VITE_API_URL || ''}/workspace/${workspaceId}/members/${userId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    })

    if (!response.ok) {
      const result = await response.json()
      throw new Error(result.detail || 'Could not remove member.')
    }
  }

  async function deleteWorkspace(workspaceId: number) {
    const token = sessionStorage.getItem('teamflow.token')
    if (!token) throw new Error('Your session has expired.')

    const response = await fetch(`${import.meta.env.VITE_API_URL || ''}/workspace/${workspaceId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    })

    if (!response.ok) {
      const result = await response.json()
      throw new Error(result.detail || 'Could not delete workspace.')
    }
  }

  async function handleLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setLoading(true)

    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL || ''}/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          username: email,
          password,
        }),
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.detail || 'Invalid email or password')
      }

      sessionStorage.setItem('teamflow.token', result.access_token)

      const userResponse = await fetch(`${import.meta.env.VITE_API_URL || ''}/auth/me`, {
        headers: {
          Authorization: `Bearer ${result.access_token}`,
        },
      })

      if (!userResponse.ok) {
        sessionStorage.removeItem('teamflow.token')
        throw new Error('Could not verify your session. Please try again.')
      }

      const userData = await userResponse.json()
      setUser(userData)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Something went wrong. Please try again.',
      )
    } finally {
      setLoading(false)
    }
  }

  function handleLogout() {
    sessionStorage.removeItem('teamflow.token')
    setUser(null)
    setPassword('')
  }

  useEffect(() => {
    if (checkingSession) return
    const onDashboard = ['/dashboard', '/workspaces', '/tasks', '/notifications', '/webhooks', '/account', '/about'].includes(window.location.pathname)
      || /^\/tasks\/\d+\/\d+$/.test(window.location.pathname)
    if (user && !onDashboard) window.location.replace('/dashboard')
    if (!user && onDashboard) window.location.replace('/login')
  }, [checkingSession, user])

  if (checkingSession) {
    return <div className="login-site"><TeamFlowLoader page label="Checking session..."/></div>
  }

  if (user && window.location.pathname === '/about') {
    return <AboutPage user={user} onLogout={handleLogout} />
  }

  const taskRoute = /^\/tasks\/(\d+)\/(\d+)$/.exec(window.location.pathname)
  if (user && taskRoute) {
    return <TaskDetailsPage user={user} onLogout={handleLogout} workspaceId={Number(taskRoute[1])} taskId={Number(taskRoute[2])} loadMembers={loadWorkspaceMembers} />
  }

  if (user && window.location.pathname === '/account') {
    return <AccountPage user={user} onLogout={handleLogout} />
  }

  if (user && window.location.pathname === '/webhooks') {
    return <WebhooksPage user={user} onLogout={handleLogout} loadMembers={loadWorkspaceMembers} />
  }

  if (user && window.location.pathname === '/notifications') {
    return <NotificationsPage user={user} onLogout={handleLogout} />
  }

  if (user && window.location.pathname === '/tasks') {
    return <TasksPage user={user} onLogout={handleLogout} loadMembers={loadWorkspaceMembers} />
  }

  if (user && window.location.pathname === '/workspaces') {
    return (
     <WorkspacesPage
      user={user}
      onLogout={handleLogout}
      operations={{
        list: listWorkspaces,
        create: createWorkspace,
        members: loadWorkspaceMembers,
        addMember: addWorkspaceMember,
        removeMember: removeWorkspaceMember,
        deleteWorkspace: deleteWorkspace,
      }}
/>
    )
  }
  
  if (user) {
  return <DashboardPage user={user} onLogout={handleLogout} />
}

  return (
    <div className="login-site">
      <header className="login-header">
        <a className="login-brand" href="/"><Mark /> TeamFlow</a>
        <a className="login-back" href="/">← Back to home</a>
      </header>

      <main className="login-main">
        <motion.section className="login-visual" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: .45 }}>
          <div className="login-eyebrow"><span /> TEAM COLLABORATION</div>
          <WorkspaceArt />
          <h2>Your workspace,<br /><em>in sync.</em></h2>
          <p>Bring your team, tasks and updates together in TeamFlow.</p>
        </motion.section>

        <motion.section className="login-card" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .35 }}>
          <div className="login-card-mark"><Mark /></div>
          <div className="login-eyebrow"><span /> TEAMFLOW ACCOUNT</div>
          <h1>Welcome</h1>
          <p>Sign in to open your TeamFlow workspaces.</p>

          <form className="login-fields" onSubmit={handleLogin}>
            <label>
              Email address
              <input
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </label>

            <label>
              Password
              <input
                type="password"
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </label>

            {error && <p role="alert">{error}</p>}

            <button type="submit" disabled={loading}>
              {loading ? 'Signing in...' : 'Sign in'} <span>→</span>
            </button>
          </form>
          <p className="login-register-link">
            Don't have an account? <a href="/register">Create an account</a>
          </p>
        </motion.section>
      </main>
    </div>
  )
}

