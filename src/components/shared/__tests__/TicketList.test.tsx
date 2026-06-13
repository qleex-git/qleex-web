import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'
import { TicketList } from '../TicketList'
import type { SupportTicket } from '@/types/api'

function makeTicket(overrides: Partial<SupportTicket> = {}): SupportTicket {
  return {
    id: 't1', authorId: 'u1', authorName: 'Client', authorRole: 'CLIENT',
    bookingId: undefined, type: 'GENERAL', status: 'OPEN', category: 'OTHER',
    severity: 'STANDARD', source: 'DIRECT', subject: 'Test ticket',
    replyCount: 1, lastReplyAt: '2025-06-01T10:00:00Z', lastReplyPreview: 'Hello',
    lastReplyByRole: 'CLIENT', waitingFor: 'SUPPORT', hasUnreadStaffReply: false,
    createdAt: '2025-06-01T10:00:00Z', updatedAt: '2025-06-01T10:00:00Z',
    ...overrides,
  }
}

describe('TicketList', () => {
  it('renders ticket items with status badges', () => {
    render(<TicketList tickets={[makeTicket()]} onSelect={vi.fn()} />)
    expect(screen.getByText('Test ticket')).toBeInTheDocument()
    expect(screen.getByText('Открыт')).toBeInTheDocument()
  })

  it('calls onSelect when ticket clicked', () => {
    const onSelect = vi.fn()
    render(<TicketList tickets={[makeTicket()]} onSelect={onSelect} />)
    fireEvent.click(screen.getByTestId('ticket-item'))
    expect(onSelect).toHaveBeenCalledWith('t1')
  })

  it('renders empty state when no tickets', () => {
    render(<TicketList tickets={[]} onSelect={vi.fn()} />)
    expect(screen.getByTestId('tickets-empty')).toBeInTheDocument()
    expect(screen.getByText('У вас пока нет обращений')).toBeInTheDocument()
  })

  it('shows centered "Создать обращение" in empty state when onCreate given', () => {
    const onCreate = vi.fn()
    render(<TicketList tickets={[]} onSelect={vi.fn()} onCreate={onCreate} />)
    fireEvent.click(screen.getByText('Создать обращение'))
    expect(onCreate).toHaveBeenCalled()
  })

  it('hides author by default, shows role badge + name when showAuthor (support inbox)', () => {
    const t = makeTicket({ authorRole: 'MASTER', authorName: 'Анна' })
    const { rerender } = render(<TicketList tickets={[t]} onSelect={vi.fn()} />)
    expect(screen.queryByText('Мастер')).not.toBeInTheDocument()
    rerender(<TicketList tickets={[t]} onSelect={vi.fn()} showAuthor />)
    expect(screen.getByText('Мастер')).toBeInTheDocument()
    expect(screen.getByText('Анна')).toBeInTheDocument()
  })

  it('shows waiting state for waitingFor=SUPPORT', () => {
    render(<TicketList tickets={[makeTicket({ waitingFor: 'SUPPORT' })]} onSelect={vi.fn()} />)
    expect(screen.getByText('Ждём ответ поддержки')).toBeInTheDocument()
  })

  it('shows waiting state for waitingFor=USER', () => {
    render(<TicketList tickets={[makeTicket({ waitingFor: 'USER' })]} onSelect={vi.fn()} />)
    expect(screen.getByText('Поддержка ответила')).toBeInTheDocument()
  })

  it('shows unread indicator for hasUnreadStaffReply', () => {
    render(<TicketList tickets={[makeTicket({ hasUnreadStaffReply: true })]} onSelect={vi.fn()} />)
    expect(screen.getByTestId('unread-dot')).toBeInTheDocument()
  })

  it('shows type label for COMPLAINT vs GENERAL', () => {
    render(<TicketList tickets={[
      makeTicket({ id: 't1', type: 'COMPLAINT' }),
      makeTicket({ id: 't2', type: 'GENERAL' }),
    ]} onSelect={vi.fn()} />)
    expect(screen.getByText('Жалоба')).toBeInTheDocument()
    expect(screen.getByText('Вопрос')).toBeInTheDocument()
  })
})
