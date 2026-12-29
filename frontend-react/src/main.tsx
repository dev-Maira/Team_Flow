import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'framer-motion'
import { LandingPage } from './LandingPage'
import { LoginPage } from './LoginPage'
import { RegisterPage } from './RegisterPage'
import './styles.css'
import { applyTheme, getPreferences } from './preferences'

applyTheme(getPreferences().theme)
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      {window.location.pathname === '/register' ? <RegisterPage />
        : ['/login', '/dashboard', '/workspaces', '/tasks', '/notifications', '/webhooks', '/account', '/about'].includes(window.location.pathname)
          || /^\/tasks\/\d+\/\d+$/.test(window.location.pathname) ? <LoginPage /> : <LandingPage />}
    </MotionConfig>
  </StrictMode>,
)