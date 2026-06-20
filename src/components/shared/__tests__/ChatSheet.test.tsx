import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const mockSend = vi.fn()
const mockMarkRead = vi.fn()
const mockRetry = vi.fn()

// Mutable so individual tests can flip chatWritable.
let mockThreadInfo = { threadId: 't1', bookingId: 'b1', chatAvailable: true, chatWritable: true, chatWritableUntil: null as string | null, chatClosed: false, unreadCount: 0, peerLastReadAt: null as string | null }

type Msg = {
  id: string; senderId: string; senderName: string | null; senderRole: string
  isMe: boolean; message: string; messageType: string; visibility: string; createdAt: string
  systemAction?: string | null
}
const DEFAULT_MESSAGES: Msg[] = [
  { id: 'm1', senderId: 'c1', senderName: 'Client', senderRole: 'CLIENT', isMe: true, message: 'Hello', messageType: 'TEXT', visibility: 'ALL', createdAt: '2025-06-01T10:00:00Z' },
  { id: 'm2', senderId: 'm1', senderName: 'Master', senderRole: 'MASTER', isMe: false, message: 'Hi there', messageType: 'TEXT', visibility: 'ALL', createdAt: '2025-06-01T10:01:00Z' },
]
let mockMessages: Msg[] = DEFAULT_MESSAGES

vi.mock('@/hooks/useChat', () => ({
  useChat: (bookingId: string, enabled: boolean) => ({
    messages: enabled ? mockMessages : [],
    threadInfo: { ...mockThreadInfo, bookingId },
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

describe('ChatSheet', () => {
  beforeEach(() => {
    mockThreadInfo = { threadId: 't1', bookingId: 'b1', chatAvailable: true, chatWritable: true, chatWritableUntil: null, chatClosed: false, unreadCount: 0, peerLastReadAt: null }
    mockMessages = DEFAULT_MESSAGES
  })

  it('renders message list', () => {
    render(<ChatSheet bookingId="b1" title="Анна Иванова" open onOpenChange={vi.fn()} />, { wrapper })
    expect(screen.getByText('Hello')).toBeInTheDocument()
    expect(screen.getByText('Hi there')).toBeInTheDocument()
  })

  it('renders the peer name as the title', () => {
    render(<ChatSheet bookingId="b1" title="Анна Иванова" open onOpenChange={vi.fn()} />, { wrapper })
    expect(screen.getByText('Анна Иванова')).toBeInTheDocument()
  })

  it('send button disabled when empty', () => {
    render(<ChatSheet bookingId="b1" title="Анна Иванова" open onOpenChange={vi.fn()} />, { wrapper })
    const sendBtn = screen.getByTestId('chat-send-btn')
    expect(sendBtn).toBeDisabled()
  })

  it('send button disabled when chatWritable is false', () => {
    mockThreadInfo = { ...mockThreadInfo, chatWritable: false }
    render(<ChatSheet bookingId="b1" title="Анна Иванова" open fallbackWritable={false} onOpenChange={vi.fn()} />, { wrapper })
    const sendBtn = screen.getByTestId('chat-send-btn')
    expect(sendBtn).toBeDisabled()
  })

  it('shows empty state when no messages', () => {
    render(<ChatSheet bookingId="b1" title="Анна Иванова" open={false} onOpenChange={vi.fn()} />, { wrapper })
    // When not enabled, messages are empty but sheet is not open so nothing visible
  })

  it('renders a MASTER_ONLY system request card with a Подтвердить action', () => {
    mockMessages = [
      { id: 'sys1', senderId: 'm1', senderName: null, senderRole: 'SYSTEM', isMe: false, message: 'Новая заявка на запись', messageType: 'SYSTEM', visibility: 'MASTER_ONLY', createdAt: '2025-06-01T10:00:00Z' },
    ]
    const onConfirm = vi.fn()
    render(<ChatSheet bookingId="b1" title="Иван" open bookingStatus="PENDING" onConfirmBooking={onConfirm} onOpenChange={vi.fn()} />, { wrapper })
    expect(screen.getByTestId('chat-bubble-system')).toBeInTheDocument()
    const confirmBtn = screen.getByTestId('system-action-primary')
    confirmBtn.click()
    expect(onConfirm).toHaveBeenCalled()
  })

  it('shows a read tick (✓✓) when the peer has read my message', () => {
    mockThreadInfo = { ...mockThreadInfo, peerLastReadAt: '2025-06-01T12:00:00Z' } // after m1
    render(<ChatSheet bookingId="b1" title="Анна Иванова" open onOpenChange={vi.fn()} />, { wrapper })
    expect(screen.getByTestId('bubble-read')).toBeInTheDocument()
  })

  it('renders the pinned booking-context header', () => {
    render(<ChatSheet bookingId="b1" title="Анна" open contextSubtitle="Маникюр · 1 июн · Подтверждена" onOpenChange={vi.fn()} />, { wrapper })
    expect(screen.getByTestId('chat-context-header')).toHaveTextContent('Маникюр')
  })

  it('renders a day separator for the message day', () => {
    render(<ChatSheet bookingId="b1" title="Анна" open onOpenChange={vi.fn()} />, { wrapper })
    // DEFAULT_MESSAGES are dated 2025-06-01 → a "1 июня" separator chip.
    expect(screen.getByText('1 июня')).toBeInTheDocument()
  })

  it('shows a delivered tick (✓) when the peer has not read yet', () => {
    mockThreadInfo = { ...mockThreadInfo, peerLastReadAt: null }
    render(<ChatSheet bookingId="b1" title="Анна Иванова" open onOpenChange={vi.fn()} />, { wrapper })
    expect(screen.getByTestId('bubble-delivered')).toBeInTheDocument()
  })

  it('renders an "Оставить отзыв" action on a REVIEW_REQUEST auto-card', () => {
    mockMessages = [
      { id: 'sys1', senderId: 'm1', senderName: null, senderRole: 'SYSTEM', isMe: false, message: 'Как прошёл визит?', messageType: 'SYSTEM', visibility: 'CLIENT_ONLY', systemAction: 'REVIEW_REQUEST', createdAt: '2025-06-01T10:00:00Z' },
    ]
    render(<ChatSheet bookingId="b1" title="Анна" open onOpenChange={vi.fn()} />, { wrapper })
    expect(screen.getByTestId('system-action-primary')).toHaveTextContent('Оставить отзыв')
  })

  it('renders a "Записаться снова" action on a REBOOK auto-card', () => {
    mockMessages = [
      { id: 'sys1', senderId: 'm1', senderName: null, senderRole: 'SYSTEM', isMe: false, message: 'Пора повторить?', messageType: 'SYSTEM', visibility: 'CLIENT_ONLY', systemAction: 'REBOOK', createdAt: '2025-06-01T10:00:00Z' },
    ]
    render(<ChatSheet bookingId="b1" title="Анна" open onOpenChange={vi.fn()} />, { wrapper })
    expect(screen.getByTestId('system-action-primary')).toHaveTextContent('Записаться снова')
  })

  it('hides the confirm action once the booking is confirmed', () => {
    mockMessages = [
      { id: 'sys1', senderId: 'm1', senderName: null, senderRole: 'SYSTEM', isMe: false, message: 'Новая заявка', messageType: 'SYSTEM', visibility: 'MASTER_ONLY', createdAt: '2025-06-01T10:00:00Z' },
    ]
    render(<ChatSheet bookingId="b1" title="Иван" open bookingStatus="CONFIRMED" onConfirmBooking={vi.fn()} onOpenChange={vi.fn()} />, { wrapper })
    expect(screen.queryByTestId('system-action-primary')).not.toBeInTheDocument()
  })
})
