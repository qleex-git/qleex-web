import { describe, it, expect, vi, beforeAll } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'
import { TicketDetail } from '../TicketDetail'

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn()
})
import type { TicketDetail as TicketDetailType } from '@/types/api'

function makeDetail(overrides: Partial<TicketDetailType['ticket']> = {}, repliesOverrides: TicketDetailType['replies'] = []): TicketDetailType {
  return {
    ticket: {
      id: 't1', authorId: 'u1', authorName: 'Client', authorRole: 'CLIENT',
      bookingId: undefined, type: 'GENERAL', status: 'OPEN', category: 'OTHER',
      severity: 'STANDARD', source: 'DIRECT', subject: 'Test subject',
      replyCount: 1, lastReplyAt: '2025-06-01T10:00:00Z', lastReplyPreview: 'Hello',
      lastReplyByRole: 'CLIENT', waitingFor: 'SUPPORT', hasUnreadStaffReply: false,
      createdAt: '2025-06-01T10:00:00Z', updatedAt: '2025-06-01T10:00:00Z',
      ...overrides,
    },
    replies: repliesOverrides.length > 0 ? repliesOverrides : [
      { id: 'r1', authorId: 'u1', authorName: 'Client', authorRole: 'CLIENT' as const, message: 'Hello', isInternal: false, createdAt: '2025-06-01T10:00:00Z' },
    ],
    booking: undefined,
  }
}

describe('TicketDetail', () => {
  it('renders ticket header with subject and status', () => {
    render(<TicketDetail detail={makeDetail()} onReply={vi.fn()} isReplying={false} />)
    expect(screen.getByText('Test subject')).toBeInTheDocument()
    expect(screen.getByText('Открыт')).toBeInTheDocument()
  })

  it('renders reply thread in chronological order', () => {
    const replies = [
      { id: 'r1', authorId: 'u1', authorName: 'Client', authorRole: 'CLIENT' as const, message: 'First', isInternal: false, createdAt: '2025-06-01T10:00:00Z' },
      { id: 'r2', authorId: 'u2', authorName: 'Support', authorRole: 'SUPPORT' as const, message: 'Second', isInternal: false, createdAt: '2025-06-01T11:00:00Z' },
    ]
    render(<TicketDetail detail={makeDetail({}, replies)} onReply={vi.fn()} isReplying={false} />)
    const items = screen.getAllByTestId('reply-item')
    expect(items).toHaveLength(2)
    expect(items[0]).toHaveTextContent('First')
    expect(items[1]).toHaveTextContent('Second')
  })

  it('shows author role badges', () => {
    const replies = [
      { id: 'r1', authorId: 'u2', authorName: 'Agent', authorRole: 'SUPPORT' as const, message: 'Help', isInternal: false, createdAt: '2025-06-01T10:00:00Z' },
    ]
    render(<TicketDetail detail={makeDetail({}, replies)} onReply={vi.fn()} isReplying={false} />)
    expect(screen.getByText(/Поддержка/)).toBeInTheDocument()
  })

  it('reply form submits message', () => {
    const onReply = vi.fn().mockResolvedValue(undefined)
    render(<TicketDetail detail={makeDetail()} onReply={onReply} isReplying={false} />)
    fireEvent.change(screen.getByTestId('reply-input'), { target: { value: 'My reply' } })
    fireEvent.submit(screen.getByTestId('reply-input').closest('form')!)
    expect(onReply).toHaveBeenCalledWith('My reply', false)
  })

  it('hides reply form for CLOSED ticket', () => {
    render(<TicketDetail detail={makeDetail({ status: 'CLOSED' })} onReply={vi.fn()} isReplying={false} />)
    expect(screen.queryByTestId('reply-input')).not.toBeInTheDocument()
  })

  it('shows resolved banner with reopen explanation', () => {
    render(<TicketDetail detail={makeDetail({ status: 'RESOLVED' })} onReply={vi.fn()} isReplying={false} />)
    expect(screen.getByTestId('resolved-banner')).toBeInTheDocument()
    expect(screen.getByText(/просто ответьте/)).toBeInTheDocument()
  })

  it('shows booking context summary for COMPLAINT', () => {
    const detail: TicketDetailType = {
      ...makeDetail({ type: 'COMPLAINT', bookingId: 'b1' }),
      booking: {
        id: 'b1', clientName: 'Client', masterName: 'Master',
        serviceTitle: 'Haircut', startsAt: '2025-06-01T10:00:00Z', status: 'COMPLETED',
      },
    }
    render(<TicketDetail detail={detail} onReply={vi.fn()} isReplying={false} />)
    expect(screen.getByTestId('booking-context')).toBeInTheDocument()
    expect(screen.getByText(/Haircut/)).toBeInTheDocument()
  })
})
