import type { Workspace } from './WorkspacesPage'
import { apiFetch } from './api'

export type DashboardSummary = {
  total_workspaces: number
  total_tasks: number
  my_assigned_tasks?: number
  total_team_members: number
  tasks_by_status: Record<string, number>
}

// Share in-flight reads, including React's development remounts.
const pending = new Map<string, { token: string; request: Promise<unknown> }>()

function read<T>(path: string): Promise<T> {
  const token = sessionStorage.getItem('teamflow.token')
  if (!token) return Promise.reject(new Error('Your session has expired. Please log in again.'))
  const existing = pending.get(path)
  if (existing?.token === token) return existing.request as Promise<T>
  const request = apiFetch(path, { headers: { Authorization: `Bearer ${token}` } })
    .then(async response => {
      if (!response.ok) throw new Error('Could not load the requested information. Please try again.')
      return await response.json() as T
    })
    .finally(() => { if (pending.get(path)?.request === request) pending.delete(path) })
  pending.set(path, { token, request })
  return request
}

export const invalidateWorkspaceList = () => { pending.delete('/workspace/') }
export const listWorkspaces = () => read<Workspace[]>('/workspace/')
export const getDashboardSummary = () => read<DashboardSummary>('/dashboard/summary')

export type TaskStatus = 'todo' | 'in_progress' | 'completed'
export type Task = {
  id: number
  created_by_id: number | null
  created_by_name: string | null
  workspace_id: number
  workspace_name: string
  assigned_to_id: number | null
  assignee_name: string | null
  title: string
  description: string | null
  due_date: string | null
  status: TaskStatus
  created_at: string
}
type TaskInput = {
  title: string
  assigned_to_id: number | null
  description?: string | null
  due_date?: string | null
}
const taskListPath = (workspaceId: number) => '/task/' + workspaceId + '/tasks'
export const loadTasks = (workspaceId: number) => read<Task[]>(taskListPath(workspaceId))

async function writeTask(path: string, workspaceId: number, method: string, body?: unknown) {
  const token = sessionStorage.getItem('teamflow.token')
  if (!token) throw new Error('Your session has expired. Please log in again.')
  const response = await apiFetch(path, {
    method,
    headers: { Authorization: 'Bearer ' + token, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!response.ok) {
    const result = await response.json().catch(() => null)
    throw new Error(typeof result?.detail === 'string' ? result.detail : 'Could not complete the task action.')
  }
  pending.delete(taskListPath(workspaceId))
}
export const saveTask = (workspaceId: number, input: TaskInput, taskId?: number) =>
  writeTask(taskListPath(workspaceId) + (taskId === undefined ? '' : '/' + taskId), workspaceId, taskId === undefined ? 'POST' : 'PUT', input)
export const changeTaskStatus = (workspaceId: number, taskId: number, status: TaskStatus) =>
  writeTask(taskListPath(workspaceId) + '/' + taskId + '/status', workspaceId, 'PATCH', { status })
export const deleteTask = (workspaceId: number, taskId: number) =>
  writeTask(taskListPath(workspaceId) + '/' + taskId, workspaceId, 'DELETE')
export type TeamNotification = {
  id: number
  user_id: number
  task_id: number | null
  workspace_id: number
  message: string
  is_read: boolean
  created_at: string
}
export const listNotifications = () => read<TeamNotification[]>('/notification/')
export async function markNotificationRead(id: number) {
  const token = sessionStorage.getItem('teamflow.token')
  if (!token) throw new Error('Your session has expired. Please log in again.')
  const response = await apiFetch('/notification/notification/' + id + '/read', {
    method: 'PATCH', headers: { Authorization: 'Bearer ' + token },
  })
  if (!response.ok) throw new Error('Could not mark the notification as read.')
  pending.delete('/notification/')
}
export type Webhook = { id: number; workspace_id: number; url: string; events: string[]; is_active: boolean }
type WebhookInput = { url?: string; events: string[]; is_active?: boolean }
const webhookPath = (workspaceId: number) => '/webhook/' + workspaceId + '/webhooks'
export const listWebhooks = (workspaceId: number) => read<Webhook[]>(webhookPath(workspaceId))

async function writeWebhook(workspaceId: number, method: string, id?: number, input?: WebhookInput) {
  const token = sessionStorage.getItem('teamflow.token')
  if (!token) throw new Error('Your session has expired. Please log in again.')
  const path = webhookPath(workspaceId)
  const response = await apiFetch(path + (id === undefined ? '' : '/' + id), {
    method,
    headers: { Authorization: 'Bearer ' + token, ...(input ? { 'Content-Type': 'application/json' } : {}) },
    body: input ? JSON.stringify(input) : undefined,
  })
  // Do not surface response bodies, which can contain endpoint URLs.
  if (!response.ok) throw new Error('Could not complete the webhook action.')
  pending.delete(path)
}
export const saveWebhook = (workspaceId: number, input: WebhookInput, id?: number) =>
  writeWebhook(workspaceId, id === undefined ? 'POST' : 'PUT', id, input)
export const deleteWebhook = (workspaceId: number, id: number) => writeWebhook(workspaceId, 'DELETE', id)