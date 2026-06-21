import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/hooks/useMediaQuery', () => ({ useMediaQuery: () => false }))
vi.mock('@/lib/focus', () => ({ restoreFocus: vi.fn() }))

const openClientChat = vi.fn()
const listByThread = vi.fn()
const markReadByThread = vi.fn()
const sendByThread = vi.fn()
vi.mock('@/lib/api', () => ({
  chatApi: {
    openClientChat: (...a: unknown[]) => openClientChat(...a),
    listByThread: (...a: unknown[]) => listByThread(...a),
    markReadByThread: (...a: unknown[]) => markReadByThread(...a),
    sendByThread: (...a: unknown[]) => sendByThread(...a),
  },
}))

import { PairChatSheet } from '../PairChatSheet'

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => {
  openClientChat.mockReset()
  listByThread.mockReset()
  markReadByThread.mockReset()
  sendByThread.mockReset()
  listByThread.mockResolvedValue({ data: { data: { messages: [], threadInfo: { threadId: 't1', bookingId: null, chatAvailable: true, chatWritable: true, chatWritableUntil: null, chatClosed: false, unreadCount: 0 } } } })
  markReadByThread.mockResolvedValue({ data: { data: { count: 0 } } })
})

describe('PairChatSheet — initiate mode', () => {
  it('shows the first-message hint and does not list before a thread exists', () => {
    render(<PairChatSheet open onOpenChange={vi.fn()} title="Анна" clientId="c1" />, { wrapper })
    expect(screen.getByTestId('pair-chat-empty')).toHaveTextContent('Напишите первое сообщение')
    // No thread yet → never lists.
    expect(listByThread).not.toHaveBeenCalled()
    // Attachments are disabled until a thread exists (initiate is text-only).
    expect(screen.getByTestId('pair-chat-attach-btn')).toBeDisabled()
  })

  it('first send calls openClientChat(clientId, message), then switches to thread addressing', async () => {
    openClientChat.mockResolvedValue({ data: { data: { threadId: 't1', message: { id: 'm1', senderId: 'u-master', senderName: null, senderRole: 'MASTER', isMe: true, message: 'Привет', messageType: 'TEXT', createdAt: '2026-06-01T10:00:00Z' } } } })
    render(<PairChatSheet open onOpenChange={vi.fn()} title="Анна" clientId="c1" />, { wrapper })

    fireEvent.change(screen.getByTestId('pair-chat-input'), { target: { value: 'Привет' } })
    fireEvent.click(screen.getByTestId('pair-chat-send-btn'))

    await waitFor(() => expect(openClientChat).toHaveBeenCalledTimes(1))
    expect(openClientChat).toHaveBeenCalledWith('c1', expect.objectContaining({ message: 'Привет' }))
    // After the thread resolves, the sheet starts listing that thread.
    await waitFor(() => expect(listByThread).toHaveBeenCalledWith('t1', expect.anything()))
  })

  it('guards against a double-fire opening two threads', async () => {
    let resolve!: (v: unknown) => void
    openClientChat.mockReturnValue(new Promise((r) => { resolve = r }))
    render(<PairChatSheet open onOpenChange={vi.fn()} title="Анна" clientId="c1" />, { wrapper })

    fireEvent.change(screen.getByTestId('pair-chat-input'), { target: { value: 'Привет' } })
    const btn = screen.getByTestId('pair-chat-send-btn')
    // Two rapid clicks before the in-flight openClientChat settles.
    fireEvent.click(btn)
    fireEvent.click(btn)

    expect(openClientChat).toHaveBeenCalledTimes(1)
    resolve({ data: { data: { threadId: 't1', message: { id: 'm1', senderId: 'u', senderName: null, senderRole: 'MASTER', isMe: true, message: 'Привет', messageType: 'TEXT', createdAt: '2026-06-01T10:00:00Z' } } } })
    await waitFor(() => expect(listByThread).toHaveBeenCalledWith('t1', expect.anything()))
    expect(openClientChat).toHaveBeenCalledTimes(1)
  })
})

describe('PairChatSheet — thread mode', () => {
  it('lists by threadId and never calls openClientChat', async () => {
    render(<PairChatSheet open onOpenChange={vi.fn()} title="Анна" threadId="t9" />, { wrapper })
    await waitFor(() => expect(listByThread).toHaveBeenCalledWith('t9', expect.anything()))
    expect(openClientChat).not.toHaveBeenCalled()
  })
})
