'use client'

import { useAuthStore } from '@/stores/auth'
import { useUnreadCount } from '@/hooks/useNotifications'
import { useChatUnreadTotal } from '@/hooks/useChatInbox'
import { usePendingBookingsCount } from '@/hooks/usePendingBookingsCount'
import { useAppBadge } from '@/hooks/useAppBadge'

/**
 * Client-surface app-icon badge: unread notifications + unread chats.
 * Renders nothing — it only drives `navigator.setAppBadge`. Mount once inside
 * the authenticated client chrome. Mirrors the same sources the bottom-nav tab
 * badges use, so the OS icon count matches the in-app badges exactly.
 */
export function AppBadge() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const { data: unread } = useUnreadCount(isAuthenticated)
  const { data: chatUnread } = useChatUnreadTotal(isAuthenticated)
  useAppBadge(isAuthenticated ? (unread ?? 0) + (chatUnread ?? 0) : 0)
  return null
}

/**
 * Master-surface app-icon badge: unread notifications + unread chats + pending
 * bookings (the same three signals the master bottom-nav surfaces).
 */
export function MasterAppBadge() {
  const { data: unread } = useUnreadCount()
  const { data: chatUnread } = useChatUnreadTotal()
  const pending = usePendingBookingsCount()
  useAppBadge((unread ?? 0) + (chatUnread ?? 0) + pending)
  return null
}
