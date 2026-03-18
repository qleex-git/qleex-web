import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const mockPush = vi.fn()

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush, replace: vi.fn(), back: vi.fn() }),
  usePathname: () => '/notifications',
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock('@/hooks/useRequireAuth', () => ({
  useRequireAuth: () => true,
}))

const mockMarkRead = vi.fn()

vi.mock('@/hooks/useNotifications', () => ({
  useNotifications: vi.fn(),
  useMarkRead: () => ({ mutate: mockMarkRead }),
  useUnreadCount: () => ({ data: 0 }),
  UNREAD_KEY: ['notifications', 'unread-count'],
}))

import NotificationsPage from '../page'
import { useNotifications } from '@/hooks/useNotifications'
import type { InboxNotification } from '@/types/api'

const mockUseNotifications = vi.mocked(useNotifications)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

const now = new Date()
const notification: InboxNotification = {
  id: 'n1',
  type: 'BOOKING_CREATED',
  title: 'Новая запись',
  body: 'Haircut — 10:00',
  entityId: 'b1',
  entityType: 'BOOKING',
  read: false,
  createdAt: now.toISOString(),
}

const readNotification: InboxNotification = {
  id: 'n2',
  type: 'TICKET_RESOLVED',
  title: 'Обращение решено',
  body: 'Test subject',
  entityId: 't1',
  entityType: 'TICKET',
  read: true,
  createdAt: new Date(now.getTime() - 86400000 * 2).toISOString(),
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('NotificationsPage', () => {
  it('renders notification list with date grouping', () => {
    mockUseNotifications.mockReturnValue({
      data: [notification, readNotification],
      isLoading: false,
    } as never)
    render(<NotificationsPage />, { wrapper })
    expect(screen.getByText('Новая запись')).toBeInTheDocument()
    expect(screen.getByText('Обращение решено')).toBeInTheDocument()
    expect(screen.getByText('Сегодня')).toBeInTheDocument()
    expect(screen.getByText('Ранее')).toBeInTheDocument()
  })

  it('shows empty state with CTA when no notifications', () => {
    mockUseNotifications.mockReturnValue({ data: [], isLoading: false } as never)
    render(<NotificationsPage />, { wrapper })
    expect(screen.getByText('Нет уведомлений')).toBeInTheDocument()
    expect(screen.getByText('Найти мастера')).toBeInTheDocument()
  })

  it('marks notifications as read on mount', () => {
    mockUseNotifications.mockReturnValue({
      data: [notification],
      isLoading: false,
    } as never)
    render(<NotificationsPage />, { wrapper })
    expect(mockMarkRead).toHaveBeenCalledWith(undefined)
  })

  it('navigates to entity on click', async () => {
    const user = userEvent.setup()
    mockUseNotifications.mockReturnValue({
      data: [notification],
      isLoading: false,
    } as never)
    render(<NotificationsPage />, { wrapper })
    await user.click(screen.getByText('Новая запись'))
    expect(mockPush).toHaveBeenCalledWith('/bookings?open=b1')
  })

  it('renders mark-all-read button when unread exist', () => {
    mockUseNotifications.mockReturnValue({
      data: [notification],
      isLoading: false,
    } as never)
    render(<NotificationsPage />, { wrapper })
    expect(screen.getByText('Отметить все прочитанным')).toBeInTheDocument()
  })
})
