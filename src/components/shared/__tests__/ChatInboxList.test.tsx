import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ChatInboxRow } from '@/types/api'

const row = (over: Partial<ChatInboxRow>): ChatInboxRow => ({
  threadId: 't1', bookingId: 'b1', peerId: 'p1', peerName: 'Анна', peerAvatarUrl: null,
  serviceName: 'Маникюр', bookingStatus: 'CONFIRMED', startsAt: '2099-06-01T10:00:00Z',
  lastMessagePreview: 'Привет', lastMessageAt: '2099-06-01T09:00:00Z', lastMessageIsMine: false,
  unreadCount: 0, chatWritable: true, ...over,
})

let mockState: {
  rows: ChatInboxRow[]
  isLoading?: boolean
  isError?: boolean
}

vi.mock('@/hooks/useChatInbox', () => ({
  CHAT_INBOX_KEY: ['chat', 'inbox'],
  CHAT_UNREAD_TOTAL_KEY: ['chat', 'unread-total'],
  useChatInbox: () => ({
    data: { pages: [{ rows: mockState.rows, hasMore: false }] },
    isLoading: mockState.isLoading ?? false,
    isError: mockState.isError ?? false,
    refetch: vi.fn(),
    fetchNextPage: vi.fn(),
    hasNextPage: false,
    isFetchingNextPage: false,
  }),
}))

// ChatSheet pulls in useChat etc. — stub it to a marker so the list test stays focused.
vi.mock('@/components/shared/ChatSheet', () => ({
  ChatSheet: ({ open, title }: { open: boolean; title: string }) =>
    open ? React.createElement('div', { 'data-testid': 'chat-sheet' }, title) : null,
}))

import { ChatInboxList } from '../ChatInboxList'

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient()
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

describe('ChatInboxList', () => {
  it('renders empty state when no conversations', () => {
    mockState = { rows: [] }
    render(<ChatInboxList />, { wrapper })
    expect(screen.getByTestId('chat-inbox-empty')).toBeInTheDocument()
  })

  it('renders rows and an unread pill', () => {
    mockState = { rows: [row({ unreadCount: 3 }), row({ threadId: 't2', bookingId: 'b2', peerName: 'Иван', unreadCount: 0 })] }
    render(<ChatInboxList />, { wrapper })
    expect(screen.getAllByTestId('chat-inbox-row')).toHaveLength(2)
    expect(screen.getByText('Анна')).toBeInTheDocument()
    expect(screen.getByText('3')).toBeInTheDocument()
  })

  it('prefixes own last message with "Вы:"', () => {
    mockState = { rows: [row({ lastMessageIsMine: true, lastMessagePreview: 'до встречи' })] }
    render(<ChatInboxList />, { wrapper })
    expect(screen.getByText('Вы: до встречи')).toBeInTheDocument()
  })

  it('opens the chat sheet on row click', () => {
    mockState = { rows: [row({ peerName: 'Анна' })] }
    render(<ChatInboxList />, { wrapper })
    fireEvent.click(screen.getByText('Анна')) // peer name lives inside the row's open button
    expect(screen.getByTestId('chat-sheet')).toHaveTextContent('Анна')
  })
})
