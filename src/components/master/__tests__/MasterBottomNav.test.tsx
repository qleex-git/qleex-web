import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { HostContextProvider } from '@/hooks/useHostContext'

let mockPathname = '/master/dashboard'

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
  return render(
    React.createElement(HostContextProvider, { value: ctx as never },
      React.createElement(MasterBottomNav)
    )
  )
}

beforeEach(() => {
  mockPathname = '/master/dashboard'
})

describe('MasterBottomNav', () => {
  it('renders 4 primary tabs and "Ещё" button', () => {
    renderWithCtx()
    expect(screen.getByText('Дашборд')).toBeInTheDocument()
    expect(screen.getByText('Записи')).toBeInTheDocument()
    expect(screen.getByText('Профиль')).toBeInTheDocument()
    expect(screen.getByText('Услуги')).toBeInTheDocument()
    expect(screen.getByText('Ещё')).toBeInTheDocument()
  })

  it('"Ещё" opens Sheet with 6 secondary items including notifications', async () => {
    const user = userEvent.setup()
    renderWithCtx()

    await user.click(screen.getByText('Ещё'))

    expect(screen.getByText('Уведомления')).toBeInTheDocument()
    expect(screen.getByText('Расписание')).toBeInTheDocument()
    expect(screen.getByText('Портфолио')).toBeInTheDocument()
    expect(screen.getByText('Отзывы')).toBeInTheDocument()
    expect(screen.getByText('Подписка')).toBeInTheDocument()
    expect(screen.getByText('Салон')).toBeInTheDocument()
  })

  it('active tab has aria-current="page"', () => {
    mockPathname = '/master/bookings'
    renderWithCtx()

    const bookingsLink = screen.getByText('Записи').closest('a')
    expect(bookingsLink).toHaveAttribute('aria-current', 'page')

    const dashboardLink = screen.getByText('Дашборд').closest('a')
    expect(dashboardLink).not.toHaveAttribute('aria-current')
  })

  it('clicking a Sheet item closes the Sheet', async () => {
    const user = userEvent.setup()
    renderWithCtx()

    await user.click(screen.getByText('Ещё'))
    expect(screen.getByText('Расписание')).toBeVisible()

    await user.click(screen.getByText('Расписание'))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('dev: items have /master/ prefix', () => {
    renderWithCtx('dev')
    const dashLink = screen.getByText('Дашборд').closest('a')
    expect(dashLink).toHaveAttribute('href', '/master/dashboard')
  })

  it('master: items have short paths', () => {
    mockPathname = '/dashboard'
    renderWithCtx('master')
    const dashLink = screen.getByText('Дашборд').closest('a')
    expect(dashLink).toHaveAttribute('href', '/dashboard')
  })
})
