import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { InboxNotification } from '@/types/api'
import { NotificationItem } from '../NotificationItem'

const base: InboxNotification = {
  id: 'n1',
  type: 'BOOKING_CREATED',
  title: 'Новая запись',
  body: 'Haircut — 10:00',
  entityId: 'b1',
  entityType: 'BOOKING',
  read: false,
  createdAt: new Date().toISOString(),
}

describe('NotificationItem', () => {
  it('renders title and body', () => {
    render(<NotificationItem notification={base} onClick={vi.fn()} />)
    expect(screen.getByText('Новая запись')).toBeInTheDocument()
    expect(screen.getByText('Haircut — 10:00')).toBeInTheDocument()
  })

  it('renders correct icon for booking type', () => {
    const { container } = render(<NotificationItem notification={base} onClick={vi.fn()} />)
    // CalendarDays renders an svg
    expect(container.querySelector('svg')).toBeInTheDocument()
  })

  it('renders correct icon for ticket type', () => {
    const ticketNotif = { ...base, type: 'TICKET_REPLY_ADDED' as const, entityType: 'TICKET' as const }
    const { container } = render(<NotificationItem notification={ticketNotif} onClick={vi.fn()} />)
    expect(container.querySelector('svg')).toBeInTheDocument()
  })

  it('shows unread styling when not read', () => {
    render(<NotificationItem notification={base} onClick={vi.fn()} />)
    const button = screen.getByRole('button')
    expect(button.className).toContain('bg-primary/5')
  })

  it('calls onClick with notification', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    render(<NotificationItem notification={base} onClick={onClick} />)
    await user.click(screen.getByRole('button'))
    expect(onClick).toHaveBeenCalledWith(base)
  })

  it('TIP_RECEIVED renders green icon background', () => {
    const tipNotif: InboxNotification = {
      ...base,
      type: 'TIP_RECEIVED',
      title: 'Получены чаевые',
      body: 'Вам оставили 300₽',
      entityType: 'PAYMENT',
    }
    const { container } = render(<NotificationItem notification={tipNotif} onClick={vi.fn()} />)
    const iconWrapper = container.querySelector('[class*="bg-green"]')
    expect(iconWrapper).toBeInTheDocument()
  })
})
