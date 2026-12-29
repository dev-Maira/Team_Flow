import { isAvatarId, type AvatarId } from './avatarPresets'

export type Preferences = {
  theme: 'navy' | 'midnight' | 'aurora'
  notificationView: 'all' | 'unread'
}
const key = 'teamflow.preferences'
const defaults: Preferences = { theme: 'navy', notificationView: 'all' }

export function getPreferences(): Preferences {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? '{}')
    return {
      theme: value.theme === 'midnight' || value.theme === 'aurora' ? value.theme : 'navy',
      notificationView: value.notificationView === 'unread' ? 'unread' : 'all',
    }
  } catch { return { ...defaults } }
}

export function applyTheme(theme: Preferences['theme']) {
  document.documentElement.dataset.teamflowTheme = theme
}

export function savePreferences(preferences: Preferences) {
  localStorage.setItem(key, JSON.stringify(preferences))
  applyTheme(preferences.theme)
}

export function getAvatar(userId: number): AvatarId | null {
  try {
    const value = localStorage.getItem('teamflow.avatar.' + userId)
    return isAvatarId(value) ? value : null
  } catch { return null }
}

export function saveAvatar(userId: number, avatar: AvatarId | null) {
  const avatarKey = 'teamflow.avatar.' + userId
  if (avatar === null) localStorage.removeItem(avatarKey)
  else localStorage.setItem(avatarKey, avatar)
  window.dispatchEvent(new Event('teamflow-avatar-change'))
}
