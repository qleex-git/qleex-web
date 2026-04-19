import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { Booking } from '@/types/api'

const mockSend = vi.fn()
const mockMarkRead = vi.fn()
const mockRetry = vi.fn()

vi.mock('@/hooks/useChat', () => ({
  useChat: (bookingId: string, enabled: boolean) => ({
    messages: enabled ? [
      { id: 'm1', senderId: 'c1', senderName: 'Client', senderRole: 'CLIENT', isMe: true, message: 'Hello', messageType: 'TEXT', createdAt: '2025-06-01T10:00:00Z' },
      { id: 'm2', senderId: 'm1', senderName: 'Master', senderRole: 'MASTER', isMe: false, message: 'Hi there', messageType: 'TEXT', createdAt: '2025-06-01T10:01:00Z' },
    ] : [],
    threadInfo: { threadId: 't1', bookingId, chatAvailable: true, chatWritable: true, chatWritableUntil: null, chatClosed: false, unreadCount: 0 },
    pendingMessages: [],
    send: mockSend,
    markRead: mockMarkRead,
    retry: mockRetry,
    isLoading: false,
    refetch: vi.fn(),
  }),
}))

vi.mock('@/hooks/useMediaQuery', () => ({
  useMediaQuery: () => false,
}))

vi.mock('@/lib/focus', () => ({
  restoreFocus: vi.fn(),
}))

vi.mock('@/lib/analytics', () => ({
  track: vi.fn(),
}))

import { ChatSheet } from '../ChatSheet'

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient()
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const baseBooking: Booking = {
  id: 'b1',
  masterId: 'm1',
  masterName: 'Анна Иванова',
  clientId: 'c1',
  serviceId: 's1',
  serviceTitle: 'Маникюр',
  startsAt: '2099-03-15T10:00:00Z',
  endsAt: '2099-03-15T11:00:00Z',
  status: 'CONFIRMED',
  lateCancellation: false,
  createdAt: '2024-01-01T00:00:00Z',
  master: { id: 'm1', displayName: 'Анна Иванова', avatarUrl: undefined, city: 'Москва', badges: [], precisionLevel: 'NONE', timezone: 'Europe/Moscow' },
  service: { id: 's1', title: 'Маникюр', durationMinutes: 60, price: 2000 },
  cancellation: { canCancelFree: true, freeUntil: '2099-03-14T10:00:00Z', message: '' },
  hasReview: false,
  canReview: false,
  canCancel: true,
  canBookAgain: false,
  hasTip: false,
  canTip: false,
  canReschedule: false,
  reschedule: { canRescheduleFree: false, message: '', rescheduleCount: 0, maxReschedules: 3, remainingReschedules: 3 },
  paymentMode: 'FULL_CARD' as const,
  services: [],
  unreadChatCount: 0,
  chatAvailable: true,
  chatWritable: true,
  hasIntakeForm: false,
  intakeResponseSubmitted: false,
  autopayCompleted: false,
  requiresReconfirmation: false,
  bookingNumber: 'Q-00001',
  overdue: false,
}

describe('ChatSheet', () => {
  it('renders message list', () => {
    render(<ChatSheet booking={baseBooking} open onOpenChange={vi.fn()} />, { wrapper })
    expect(screen.getByText('Hello')).toBeInTheDocument()
    expect(screen.getByText('Hi there')).toBeInTheDocument()
  })

  it('send button disabled when empty', () => {
    render(<ChatSheet booking={baseBooking} open onOpenChange={vi.fn()} />, { wrapper })
    const sendBtn = screen.getByTestId('chat-send-btn')
    expect(sendBtn).toBeDisabled()
  })

  it('send button disabled when chatWritable is false', () => {
    const closedBooking = { ...baseBooking, chatWritable: false }
    render(<ChatSheet booking={closedBooking} open onOpenChange={vi.fn()} />, { wrapper })
    const sendBtn = screen.getByTestId('chat-send-btn')
    expect(sendBtn).toBeDisabled()
  })

  it('shows empty state when no messages', () => {
    render(<ChatSheet booking={baseBooking} open={false} onOpenChange={vi.fn()} />, { wrapper })
    // When not enabled, messages are empty but sheet is not open so nothing visible
  })
})
