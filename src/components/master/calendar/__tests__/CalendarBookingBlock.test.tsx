import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { CalendarBookingBlock, CalendarOverflowBadge } from '../CalendarBookingBlock'
import { STATUS_STYLES, type CalendarBlock, type BookingStatus } from '../calendar-utils'

function makeBlock(overrides: Partial<CalendarBlock> = {}): CalendarBlock {
  return {
    id: 'b1',
    startsAt: new Date(2026, 3, 4, 10, 0),
    endsAt: new Date(2026, 3, 4, 11, 0),
    serviceTitle: 'Маникюр',
    status: 'CONFIRMED',
    clientName: 'Анна И.',
    column: 0,
    totalColumns: 1,
    hidden: false,
    ...overrides,
  }
}

describe('CalendarBookingBlock', () => {
  it('renders service title and time', () => {
    render(
      <CalendarBookingBlock block={makeBlock()} topPx={60} heightPx={60} onSelect={vi.fn()} />
    )
    expect(screen.getByText('Маникюр')).toBeInTheDocument()
    expect(screen.getByText('10:00–11:00')).toBeInTheDocument()
  })

  it('shows client name for tall blocks (>=48px)', () => {
    render(
      <CalendarBookingBlock block={makeBlock()} topPx={0} heightPx={60} onSelect={vi.fn()} />
    )
    expect(screen.getByText('Анна И.')).toBeInTheDocument()
  })

  it('hides client name for short blocks (<48px)', () => {
    render(
      <CalendarBookingBlock block={makeBlock()} topPx={0} heightPx={30} onSelect={vi.fn()} />
    )
    expect(screen.queryByText('Анна И.')).not.toBeInTheDocument()
  })

  it('shows only time for very short blocks (<28px)', () => {
    render(
      <CalendarBookingBlock block={makeBlock()} topPx={0} heightPx={24} onSelect={vi.fn()} />
    )
    expect(screen.queryByText('Маникюр')).not.toBeInTheDocument()
    expect(screen.getByText('10:00')).toBeInTheDocument()
  })

  it('fires onSelect on click', async () => {
    const onSelect = vi.fn()
    const user = userEvent.setup()
    const block = makeBlock()

    render(<CalendarBookingBlock block={block} topPx={0} heightPx={60} onSelect={onSelect} />)
    await user.click(screen.getByText('Маникюр'))

    expect(onSelect).toHaveBeenCalledWith(block)
  })

  it.each([
    'PENDING', 'CONFIRMED', 'CLIENT_ARRIVED', 'COMPLETED', 'CANCELLED', 'NO_SHOW',
  ] as BookingStatus[])('applies correct border class for %s', (status) => {
    const { container } = render(
      <CalendarBookingBlock block={makeBlock({ status })} topPx={0} heightPx={60} onSelect={vi.fn()} />
    )
    const btn = container.querySelector('button')!
    const expected = STATUS_STYLES[status].border
    expect(btn.className).toContain(expected)
  })

  it('applies line-through for CANCELLED', () => {
    const { container } = render(
      <CalendarBookingBlock block={makeBlock({ status: 'CANCELLED' })} topPx={0} heightPx={60} onSelect={vi.fn()} />
    )
    expect(container.querySelector('button')!.className).toContain('line-through')
  })

  it('positions block with correct style', () => {
    const { container } = render(
      <CalendarBookingBlock block={makeBlock({ column: 1, totalColumns: 3 })} topPx={120} heightPx={60} onSelect={vi.fn()} />
    )
    const btn = container.querySelector('button')!
    expect(btn.style.top).toBe('120px')
    expect(btn.style.height).toBe('60px')
  })

  it('has title attribute with full info', () => {
    const { container } = render(
      <CalendarBookingBlock block={makeBlock()} topPx={0} heightPx={60} onSelect={vi.fn()} />
    )
    const btn = container.querySelector('button')!
    expect(btn.title).toContain('Маникюр')
    expect(btn.title).toContain('Анна И.')
  })
})

describe('CalendarBookingBlock resize (T0.7)', () => {
  it('shows a resize handle only when onResize + draggable + movable status', () => {
    const { rerender } = render(
      <CalendarBookingBlock block={makeBlock()} topPx={0} heightPx={60} onSelect={vi.fn()} isDraggable />
    )
    expect(screen.queryByLabelText('Изменить длительность')).not.toBeInTheDocument()

    rerender(
      <CalendarBookingBlock block={makeBlock()} topPx={0} heightPx={60} onSelect={vi.fn()} isDraggable onResize={vi.fn()} />
    )
    expect(screen.getByLabelText('Изменить длительность')).toBeInTheDocument()

    rerender(
      <CalendarBookingBlock block={makeBlock({ status: 'COMPLETED' })} topPx={0} heightPx={60} onSelect={vi.fn()} isDraggable onResize={vi.fn()} />
    )
    expect(screen.queryByLabelText('Изменить длительность')).not.toBeInTheDocument()
  })

  // NB: the snap math (px-delta → new minutes) is covered exhaustively by the
  // computeResizedMinutes unit tests; jsdom doesn't propagate clientY through React's
  // synthetic pointer events, so a drag-value DOM assertion would be environment-flaky.

  it('does not resize an off-grid-duration block on a tap (no real drag)', () => {
    const onResize = vi.fn()
    // 40-min block (off the 15-min grid); a tap must NOT snap it to 45.
    render(
      <CalendarBookingBlock block={makeBlock({ endsAt: new Date(2026, 3, 4, 10, 40) })} topPx={0} heightPx={40} onSelect={vi.fn()} isDraggable onResize={onResize} />
    )
    const handle = screen.getByLabelText('Изменить длительность')
    fireEvent.pointerDown(handle, { clientY: 100, pointerId: 1 })
    fireEvent.pointerUp(handle, { clientY: 100, pointerId: 1 })
    expect(onResize).not.toHaveBeenCalled()
  })

  it('does not call onResize when the duration is unchanged', () => {
    const onResize = vi.fn()
    render(
      <CalendarBookingBlock block={makeBlock()} topPx={0} heightPx={60} onSelect={vi.fn()} isDraggable onResize={onResize} />
    )
    const handle = screen.getByLabelText('Изменить длительность')
    fireEvent.pointerDown(handle, { clientY: 100, pointerId: 1 })
    fireEvent.pointerUp(handle, { clientY: 100, pointerId: 1 })
    expect(onResize).not.toHaveBeenCalled()
  })
})

describe('CalendarOverflowBadge', () => {
  it('renders hidden count', () => {
    const hidden = [
      makeBlock({ id: 'h1', clientName: 'Аня' }),
      makeBlock({ id: 'h2', clientName: 'Оля' }),
      makeBlock({ id: 'h3', clientName: 'Ира' }),
    ]
    render(<CalendarOverflowBadge hiddenBlocks={hidden} topPx={100} onSelect={vi.fn()} />)
    expect(screen.getByText('+3')).toBeInTheDocument()
  })

  it('renders nothing when there are no hidden blocks', () => {
    const { container } = render(<CalendarOverflowBadge hiddenBlocks={[]} topPx={100} onSelect={vi.fn()} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('opens the hidden list and fires onSelect', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    const hidden = [makeBlock({ id: 'h1', clientName: 'Аня' })]
    render(<CalendarOverflowBadge hiddenBlocks={hidden} topPx={100} onSelect={onSelect} />)
    await user.click(screen.getByRole('button', { name: /Показать ещё/ }))
    await user.click(await screen.findByText('Аня'))
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: 'h1' }))
  })
})

// ── Badge tests (C-1) ────────────────────────────────────────────────────

describe('CalendarBookingBlock badges', () => {
  it('shows no badges when height < 36', () => {
    const block = makeBlock({ riskLevel: 'HIGH', unreadChatCount: 5 })
    const { container } = render(
      <CalendarBookingBlock block={block} topPx={0} heightPx={30} onSelect={vi.fn()} />
    )
    expect(container.querySelector('[data-testid="badge-strip"]')).not.toBeInTheDocument()
  })

  it('shows max 1 badge when height is 36-47', () => {
    const block = makeBlock({
      riskLevel: 'HIGH',
      unreadChatCount: 3,
      paymentStatus: 'FAILED',
    })
    const { container } = render(
      <CalendarBookingBlock block={block} topPx={0} heightPx={40} onSelect={vi.fn()} />
    )
    const strip = container.querySelector('[data-testid="badge-strip"]')!
    // 1 visible badge + overflow count
    expect(strip).toBeInTheDocument()
    // Should have overflow since 3 tier-1 badges but max 1
    expect(screen.getByText('+2')).toBeInTheDocument()
  })

  it('shows max 2 badges when height is 48-63', () => {
    const block = makeBlock({
      riskLevel: 'HIGH',
      unreadChatCount: 2,
      paymentStatus: 'FAILED',
      hasIntakeForm: true,
      intakeResponseSubmitted: false,
    })
    const { container } = render(
      <CalendarBookingBlock block={block} topPx={0} heightPx={50} onSelect={vi.fn()} />
    )
    const strip = container.querySelector('[data-testid="badge-strip"]')!
    expect(strip).toBeInTheDocument()
    expect(screen.getByText('+2')).toBeInTheDocument()
  })

  it('shows full badges (up to 4) when height >= 64', () => {
    const block = makeBlock({
      riskLevel: 'HIGH',
      unreadChatCount: 2,
      paymentStatus: 'FAILED',
      hasIntakeForm: true,
      intakeResponseSubmitted: false,
    })
    const { container } = render(
      <CalendarBookingBlock block={block} topPx={0} heightPx={80} onSelect={vi.fn()} />
    )
    const strip = container.querySelector('[data-testid="badge-strip"]')!
    expect(strip).toBeInTheDocument()
    // 4 tier-1 badges, all visible
    expect(screen.queryByText(/^\+\d+$/)).not.toBeInTheDocument()
  })

  it('does not show badges for CANCELLED status', () => {
    const block = makeBlock({
      status: 'CANCELLED',
      riskLevel: 'HIGH',
      unreadChatCount: 5,
    })
    const { container } = render(
      <CalendarBookingBlock block={block} topPx={0} heightPx={80} onSelect={vi.fn()} />
    )
    expect(container.querySelector('[data-testid="badge-strip"]')).not.toBeInTheDocument()
  })

  it('does not show badges for COMPLETED status', () => {
    const block = makeBlock({
      status: 'COMPLETED',
      riskLevel: 'MEDIUM',
      paymentStatus: 'CAPTURED',
    })
    const { container } = render(
      <CalendarBookingBlock block={block} topPx={0} heightPx={80} onSelect={vi.fn()} />
    )
    expect(container.querySelector('[data-testid="badge-strip"]')).not.toBeInTheDocument()
  })

  it('does not show badges for NO_SHOW status', () => {
    const block = makeBlock({
      status: 'NO_SHOW',
      riskLevel: 'HIGH',
    })
    const { container } = render(
      <CalendarBookingBlock block={block} topPx={0} heightPx={80} onSelect={vi.fn()} />
    )
    expect(container.querySelector('[data-testid="badge-strip"]')).not.toBeInTheDocument()
  })

  it('shows no badges when no badge fields present', () => {
    const block = makeBlock()
    const { container } = render(
      <CalendarBookingBlock block={block} topPx={0} heightPx={80} onSelect={vi.fn()} />
    )
    expect(container.querySelector('[data-testid="badge-strip"]')).not.toBeInTheDocument()
  })

  it('prioritizes tier 1 over tier 2 when space is limited', () => {
    const block = makeBlock({
      riskLevel: 'HIGH',        // tier 1
      paymentStatus: 'PENDING', // tier 2
      unreadChatCount: 1,       // tier 1
    })
    const { container } = render(
      <CalendarBookingBlock block={block} topPx={0} heightPx={40} onSelect={vi.fn()} />
    )
    const strip = container.querySelector('[data-testid="badge-strip"]')!
    expect(strip).toBeInTheDocument()
    // tier 1: risk-high, chat (2 items). Max 1 visible at 40px.
    // Overflow should be +2 (1 tier-1 chat + 1 tier-2 payment-pending)
    expect(screen.getByText('+2')).toBeInTheDocument()
  })

  it('shows chat badge with count', () => {
    const block = makeBlock({ unreadChatCount: 5 })
    render(
      <CalendarBookingBlock block={block} topPx={0} heightPx={80} onSelect={vi.fn()} />
    )
    expect(screen.getByText('5')).toBeInTheDocument()
  })

  it('caps chat count display at 9+', () => {
    const block = makeBlock({ unreadChatCount: 15 })
    render(
      <CalendarBookingBlock block={block} topPx={0} heightPx={80} onSelect={vi.fn()} />
    )
    expect(screen.getByText('9+')).toBeInTheDocument()
  })

  it('shows recurring badge for tier 2', () => {
    const block = makeBlock({ recurringBookingId: 'rec-1' })
    const { container } = render(
      <CalendarBookingBlock block={block} topPx={0} heightPx={80} onSelect={vi.fn()} />
    )
    expect(container.querySelector('[data-testid="badge-strip"]')).toBeInTheDocument()
  })

  it('shows intake badge when form exists but not submitted', () => {
    const block = makeBlock({ hasIntakeForm: true, intakeResponseSubmitted: false })
    const { container } = render(
      <CalendarBookingBlock block={block} topPx={0} heightPx={80} onSelect={vi.fn()} />
    )
    expect(container.querySelector('[data-testid="badge-strip"]')).toBeInTheDocument()
  })

  it('does not show intake badge when form is submitted', () => {
    const block = makeBlock({ hasIntakeForm: true, intakeResponseSubmitted: true })
    const { container } = render(
      <CalendarBookingBlock block={block} topPx={0} heightPx={80} onSelect={vi.fn()} />
    )
    expect(container.querySelector('[data-testid="badge-strip"]')).not.toBeInTheDocument()
  })
})
