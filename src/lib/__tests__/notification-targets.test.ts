import { describe, it, expect, vi } from 'vitest'
import {
  resolveNotificationTarget,
  targetToPath,
  handleNotificationClick,
} from '../notification-targets'

describe('resolveNotificationTarget', () => {
  it('BOOKING with entityId → booking-detail', () => {
    const result = resolveNotificationTarget({ entityType: 'BOOKING', entityId: 'b1' })
    expect(result).toEqual({ type: 'booking-detail', bookingId: 'b1' })
  })

  it('BOOKING without entityId → booking-list', () => {
    const result = resolveNotificationTarget({ entityType: 'BOOKING', entityId: undefined })
    expect(result).toEqual({ type: 'booking-list' })
  })

  it('TICKET with entityId → ticket-detail', () => {
    const result = resolveNotificationTarget({ entityType: 'TICKET', entityId: 't1' })
    expect(result).toEqual({ type: 'ticket-detail', ticketId: 't1' })
  })

  it('TICKET without entityId → null', () => {
    const result = resolveNotificationTarget({ entityType: 'TICKET', entityId: undefined })
    expect(result).toBeNull()
  })

  it('REVIEW for master → review-list', () => {
    const result = resolveNotificationTarget({ entityType: 'REVIEW', entityId: 'r1' }, 'master')
    expect(result).toEqual({ type: 'review-list' })
  })

  it('REVIEW for client → booking-list', () => {
    const result = resolveNotificationTarget({ entityType: 'REVIEW', entityId: 'r1' }, 'client')
    expect(result).toEqual({ type: 'booking-list' })
  })

  it('PAYMENT with entityId → booking-detail', () => {
    const result = resolveNotificationTarget({ entityType: 'PAYMENT', entityId: 'p1' })
    expect(result).toEqual({ type: 'booking-detail', bookingId: 'p1' })
  })

  it('PAYMENT without entityId master → dashboard', () => {
    const result = resolveNotificationTarget({ entityType: 'PAYMENT', entityId: undefined }, 'master')
    expect(result).toEqual({ type: 'dashboard' })
  })

  it('PAYMENT without entityId client → booking-list', () => {
    const result = resolveNotificationTarget({ entityType: 'PAYMENT', entityId: undefined }, 'client')
    expect(result).toEqual({ type: 'booking-list' })
  })

  it('MASTER with entityId → master-profile', () => {
    const result = resolveNotificationTarget({ entityType: 'MASTER' as const, entityId: 'm1' })
    expect(result).toEqual({ type: 'master-profile', masterId: 'm1' })
  })

  it('MASTER without entityId → booking-list', () => {
    const result = resolveNotificationTarget({ entityType: 'MASTER' as const, entityId: undefined })
    expect(result).toEqual({ type: 'booking-list' })
  })

  it('WAITLIST with entityId → master-profile', () => {
    const result = resolveNotificationTarget({ entityType: 'WAITLIST' as const, entityId: 'm1' })
    expect(result).toEqual({ type: 'master-profile', masterId: 'm1' })
  })

  it('WAITLIST without entityId → booking-list', () => {
    const result = resolveNotificationTarget({ entityType: 'WAITLIST' as const, entityId: undefined })
    expect(result).toEqual({ type: 'booking-list' })
  })

  it('CHAT_THREAD with entityId → chat-thread', () => {
    const result = resolveNotificationTarget({ entityType: 'CHAT_THREAD' as const, entityId: 'th1' })
    expect(result).toEqual({ type: 'chat-thread', threadId: 'th1' })
  })

  it('CHAT_THREAD without entityId → chat-list', () => {
    const result = resolveNotificationTarget({ entityType: 'CHAT_THREAD' as const, entityId: undefined })
    expect(result).toEqual({ type: 'chat-list' })
  })
})

describe('targetToPath', () => {
  it('chat-thread client + master', () => {
    expect(targetToPath({ type: 'chat-thread', threadId: 'th1' }, 'client')).toBe('/chats?thread=th1')
    expect(targetToPath({ type: 'chat-thread', threadId: 'th1' }, 'master')).toBe('/master/chats?thread=th1')
  })

  it('chat-list client + master', () => {
    expect(targetToPath({ type: 'chat-list' }, 'client')).toBe('/chats')
    expect(targetToPath({ type: 'chat-list' }, 'master')).toBe('/master/chats')
  })

  it('booking-detail client', () => {
    expect(targetToPath({ type: 'booking-detail', bookingId: 'b1' }, 'client')).toBe('/bookings?open=b1')
  })

  it('booking-detail master', () => {
    expect(targetToPath({ type: 'booking-detail', bookingId: 'b1' }, 'master')).toBe('/master/bookings?open=b1')
  })

  it('ticket-detail client', () => {
    expect(targetToPath({ type: 'ticket-detail', ticketId: 't1' }, 'client')).toBe('/tickets/t1')
  })

  it('ticket-detail master', () => {
    expect(targetToPath({ type: 'ticket-detail', ticketId: 't1' }, 'master')).toBe('/master/tickets/t1')
  })

  it('booking-list client', () => {
    expect(targetToPath({ type: 'booking-list' }, 'client')).toBe('/bookings')
  })

  it('booking-list master', () => {
    expect(targetToPath({ type: 'booking-list' }, 'master')).toBe('/master/bookings')
  })

  it('review-list master', () => {
    expect(targetToPath({ type: 'review-list' }, 'master')).toBe('/master/reviews')
  })

  it('review-list client', () => {
    expect(targetToPath({ type: 'review-list' }, 'client')).toBe('/bookings')
  })

  it('dashboard master', () => {
    expect(targetToPath({ type: 'dashboard' }, 'master')).toBe('/master/dashboard')
  })

  it('dashboard client', () => {
    expect(targetToPath({ type: 'dashboard' }, 'client')).toBe('/bookings')
  })

  it('master-profile path', () => {
    expect(targetToPath({ type: 'master-profile', masterId: 'm1' }, 'client')).toBe('/masters/m1')
  })
})

describe('handleNotificationClick', () => {
  it('calls markRead and router.push for BOOKING with entityId', () => {
    const markRead = vi.fn()
    const router = { push: vi.fn() } as never
    const notification = { id: 'n1', entityType: 'BOOKING' as const, entityId: 'b1' } as never

    handleNotificationClick(notification, 'client', markRead, router)

    expect((router as { push: ReturnType<typeof vi.fn> }).push).toHaveBeenCalledWith('/bookings?open=b1')
    expect(markRead).toHaveBeenCalledWith(['n1'])
  })

  it('does not navigate for null target (TICKET without entityId)', () => {
    const markRead = vi.fn()
    const router = { push: vi.fn() } as never
    const notification = { id: 'n2', entityType: 'TICKET' as const, entityId: undefined } as never

    handleNotificationClick(notification, 'client', markRead, router)

    expect((router as { push: ReturnType<typeof vi.fn> }).push).not.toHaveBeenCalled()
    expect(markRead).not.toHaveBeenCalled()
  })
})
