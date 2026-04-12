import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'

import { CalendarBlockPreview } from '../CalendarBlockPreview'

function makeBlock(overrides = {}) {
  return {
    id: 'b1',
    bookingId: 'bk1',
    serviceTitle: 'Стрижка',
    clientName: 'Анна',
    clientAvatarUrl: null,
    startsAt: new Date('2025-06-15T10:00:00Z'),
    endsAt: new Date('2025-06-15T11:00:00Z'),
    status: 'CONFIRMED',
    paymentMode: 'FULL_CARD',
    unreadChatCount: 0,
    clientSegment: null,
    riskLevel: null,
    clientAlert: null,
    lastVisitNote: null,
    clientNote: null,
    top: 0,
    height: 60,
    column: 0,
    ...overrides,
  }
}

describe('CalendarBlockPreview', () => {
  it('renders service title and client name', () => {
    render(<CalendarBlockPreview block={makeBlock() as never} onOpenDetail={vi.fn()} />)
    expect(screen.getByText('Стрижка')).toBeInTheDocument()
    expect(screen.getByText('Анна')).toBeInTheDocument()
  })

  it('shows confirm button for PENDING bookings', () => {
    const onConfirm = vi.fn()
    render(<CalendarBlockPreview block={makeBlock({ status: 'PENDING' }) as never} onConfirm={onConfirm} onOpenDetail={vi.fn()} />)
    const confirmBtn = screen.getByRole('button', { name: /Подтвердить/i })
    fireEvent.click(confirmBtn)
    expect(onConfirm).toHaveBeenCalled()
  })

  it('shows arrive button for CONFIRMED bookings', () => {
    const onArrive = vi.fn()
    render(<CalendarBlockPreview block={makeBlock({ status: 'CONFIRMED' }) as never} onArrive={onArrive} onOpenDetail={vi.fn()} />)
    const arriveBtn = screen.getByRole('button', { name: /Пришёл|На месте/i })
    fireEvent.click(arriveBtn)
    expect(onArrive).toHaveBeenCalled()
  })

  it('shows complete and no-show buttons for CLIENT_ARRIVED', () => {
    render(<CalendarBlockPreview
      block={makeBlock({ status: 'CLIENT_ARRIVED' }) as never}
      onComplete={vi.fn()}
      onNoShow={vi.fn()}
      onOpenDetail={vi.fn()}
    />)
    expect(screen.getByRole('button', { name: /Завершить/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Неявка/i })).toBeInTheDocument()
  })

  it('renders unread chat indicator when unreadChatCount > 0', () => {
    const { container } = render(<CalendarBlockPreview block={makeBlock({ unreadChatCount: 3 }) as never} onOpenDetail={vi.fn()} />)
    // Chat badge may render count as text or as a badge element
    const text = container.textContent ?? ''
    expect(text).toContain('3')
  })

  it('calls onOpenDetail when detail button clicked', () => {
    const onOpen = vi.fn()
    render(<CalendarBlockPreview block={makeBlock() as never} onOpenDetail={onOpen} />)
    const detailBtn = screen.getByRole('button', { name: /Подробнее|Детали/i })
    fireEvent.click(detailBtn)
    expect(onOpen).toHaveBeenCalled()
  })

  it('shows client segment badge when set', () => {
    render(<CalendarBlockPreview block={makeBlock({ clientSegment: 'NEW' }) as never} onOpenDetail={vi.fn()} />)
    expect(screen.getByText(/Новый|NEW/i)).toBeInTheDocument()
  })
})
