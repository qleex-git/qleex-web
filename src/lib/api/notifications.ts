import { api } from './helpers'
import type { ApiResponse, InboxNotification, UnreadCount } from '@/types/api'

export const notificationsApi = {
  list: (params?: { page?: number; size?: number }) =>
    api.get<ApiResponse<InboxNotification[]>>('/app/notifications', { params }),

  unreadCount: () =>
    api.get<ApiResponse<UnreadCount>>('/app/notifications/unread-count'),

  markRead: (ids?: string[]) =>
    api.post<ApiResponse<null>>('/app/notifications/mark-read', ids ? { ids } : {}),

  getPreferences: () =>
    api.get<ApiResponse<import('@/types/api').NotificationPreferences>>('/app/notifications/preferences'),

  updatePreferences: (data: import('@/types/api').UpdateNotificationPreferences) =>
    api.put<ApiResponse<import('@/types/api').NotificationPreferences>>('/app/notifications/preferences', data),
}

// ─── Push ───────────────────────────────────────────────────────────────────

export const pushApi = {
  vapidKey: () =>
    api.get<ApiResponse<import('@/types/api').VapidPublicKey>>('/app/push/vapid-key'),

  register: (data: import('@/types/api').RegisterPushEndpoint) =>
    api.post<ApiResponse<import('@/types/api').PushEndpointInfo>>('/app/push/register', data),

  unregister: (endpoint: string) =>
    api.delete<ApiResponse<null>>('/app/push/unregister', { data: { endpoint } }),

  endpoints: () =>
    api.get<ApiResponse<import('@/types/api').PushEndpointInfo[]>>('/app/push/endpoints'),
}
