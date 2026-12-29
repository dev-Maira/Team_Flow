import { useSyncExternalStore } from 'react'
import type { TeamNotification } from './teamflowData'

let unreadCount = 0
const listeners = new Set<() => void>()

export function updateUnreadCount(items: TeamNotification[]) {
  const next = items.filter(item => !item.is_read).length
  if (next === unreadCount) return
  unreadCount = next
  listeners.forEach(listener => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function useUnreadCount() {
  return useSyncExternalStore(subscribe, () => unreadCount, () => 0)
}