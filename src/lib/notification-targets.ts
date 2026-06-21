import type { InboxNotification, NotificationEntityType } from '@/types/api'
import type { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime'

export type NotificationTarget =
  | { type: 'booking-detail'; bookingId: string }
  | { type: 'ticket-detail'; ticketId: string }
  | { type: 'master-profile'; masterId: string }
  | { type: 'chat-thread'; threadId: string }
  | { type: 'booking-list' }
  | { type: 'review-list' }
  | { type: 'chat-list' }
  | { type: 'dashboard' }

export function resolveNotificationTarget(
  notification: { entityType?: NotificationEntityType; entityId?: string },
  context?: 'client' | 'master',
): NotificationTarget | null {
  const { entityType, entityId } = notification

  switch (entityType) {
    case 'BOOKING':
      return entityId
        ? { type: 'booking-detail', bookingId: entityId }
        : { type: 'booking-list' }
    case 'TICKET':
      return entityId ? { type: 'ticket-detail', ticketId: entityId } : null
    case 'REVIEW':
      return context === 'master' ? { type: 'review-list' } : { type: 'booking-list' }
    case 'PAYMENT':
      return entityId
        ? { type: 'booking-detail', bookingId: entityId }
        : context === 'master'
          ? { type: 'dashboard' }
          : { type: 'booking-list' }
    case 'MASTER':
      return entityId
        ? { type: 'master-profile', masterId: entityId }
        : { type: 'booking-list' }
    case 'WAITLIST':
      return entityId
        ? { type: 'master-profile', masterId: entityId }
        : { type: 'booking-list' }
    case 'CHAT_THREAD':
      // Pair-chat (bookingless) message → the chat inbox, deep-linked to the thread.
      return entityId
        ? { type: 'chat-thread', threadId: entityId }
        : { type: 'chat-list' }
    default:
      return null
  }
}

export function targetToPath(
  target: NotificationTarget,
  context: 'client' | 'master',
): string {
  switch (target.type) {
    case 'booking-detail':
      return context === 'master'
        ? `/master/bookings?open=${target.bookingId}`
        : `/bookings?open=${target.bookingId}`
    case 'ticket-detail':
      return context === 'master'
        ? `/master/tickets/${target.ticketId}`
        : `/tickets/${target.ticketId}`
    case 'master-profile':
      return `/masters/${target.masterId}`
    case 'chat-thread':
      return context === 'master'
        ? `/master/chats?thread=${target.threadId}`
        : `/chats?thread=${target.threadId}`
    case 'chat-list':
      return context === 'master' ? '/master/chats' : '/chats'
    case 'booking-list':
      return context === 'master' ? '/master/bookings' : '/bookings'
    case 'review-list':
      return context === 'master' ? '/master/reviews' : '/bookings'
    case 'dashboard':
      return context === 'master' ? '/master/dashboard' : '/bookings'
  }
}

export function handleNotificationClick(
  notification: InboxNotification,
  context: 'client' | 'master',
  markRead: (ids: string[]) => void,
  router: AppRouterInstance,
) {
  const target = resolveNotificationTarget(notification, context)
  if (!target) return
  const path = targetToPath(target, context)
  router.push(path)
  markRead([notification.id])
}
