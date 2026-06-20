import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { HostContextProvider } from '@/hooks/useHostContext'

let mockPathname = '/master/bookings'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => mockPathname,
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock('@/hooks/useNotifications', () => ({
  useUnreadCount: () => ({ data: 2 }),
  UNREAD_KEY: ['notifications', 'unread-count'],
}))

import { MasterBottomNav } from '../MasterBottomNav'

function renderWithCtx(ctx = 'dev') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    React.createElement(QueryClientProvider, { client: qc },
      React.createElement(HostContextProvider, { value: ctx as never },
        React.createElement(MasterBottomNav)
      )
    )
  )
}

beforeEach(() => {
  mockPathname = '/master/bookings'
})

describe('MasterBottomNav', () => {
  it('renders 4 primary tabs and "Ещё" button', () => {
    renderWithCtx()
    expect(screen.getByText('Календарь')).toBeInTheDocument()
    expect(screen.getByText('Записи')).toBeInTheDocument()
    // Chat is now a primary master tab; Профиль moved into the "Ещё" sheet ("Аккаунт" group).
    expect(screen.getByText('Чаты')).toBeInTheDocument()
    expect(screen.getByText('Клиенты')).toBeInTheDocument()
    expect(screen.getByText('Ещё')).toBeInTheDocument()
  })

  it('"Ещё" opens Sheet with secondary items', async () => {
    const user = userEvent.setup()
    renderWithCtx()

    await user.click(screen.getByText('Ещё'))

    expect(screen.getByText('Уведомления')).toBeInTheDocument()
    expect(screen.getByText('Дашборд')).toBeInTheDocument()
    expect(screen.getByText('Услуги')).toBeInTheDocument()
    expect(screen.getByText('Портфолио')).toBeInTheDocument()
    // «Отзывы» temporarily removed from nav (see reviews-tab-hidden-2026-06-15).
    expect(screen.getByText('Аналитика')).toBeInTheDocument()
  })

  it('active tab has aria-current="page"', () => {
    mockPathname = '/master/bookings'
    renderWithCtx()

    const bookingsLink = screen.getByText('Записи').closest('a')
    expect(bookingsLink).toHaveAttribute('aria-current', 'page')

    const calendarLink = screen.getByText('Календарь').closest('a')
    expect(calendarLink).not.toHaveAttribute('aria-current')
  })

  it('clicking a Sheet item closes the Sheet', async () => {
    const user = userEvent.setup()
    renderWithCtx()

    await user.click(screen.getByText('Ещё'))
    expect(screen.getByText('Дашборд')).toBeVisible()

    await user.click(screen.getByText('Дашборд'))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('dev: items have /master/ prefix', () => {
    renderWithCtx('dev')
    const bookingsLink = screen.getByText('Записи').closest('a')
    expect(bookingsLink).toHaveAttribute('href', '/master/bookings')
  })

  it('master: items have short paths', () => {
    mockPathname = '/bookings'
    renderWithCtx('master')
    const bookingsLink = screen.getByText('Записи').closest('a')
    expect(bookingsLink).toHaveAttribute('href', '/bookings')
  })
})
