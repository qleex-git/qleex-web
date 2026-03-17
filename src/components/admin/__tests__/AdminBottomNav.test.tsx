import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

let mockPathname = '/admin'
let mockUserRole = 'ADMIN'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => mockPathname,
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: (...args: unknown[]) => {
    const state = { user: { role: mockUserRole }, logout: vi.fn() }
    const selector = args[0] as ((s: typeof state) => unknown) | undefined
    return selector ? selector(state) : state
  },
}))

import { AdminBottomNav } from '../AdminBottomNav'

beforeEach(() => {
  mockPathname = '/admin'
  mockUserRole = 'ADMIN'
})

describe('AdminBottomNav', () => {
  it('ADMIN variant: 4 primary tabs + "Ещё"', () => {
    render(<AdminBottomNav variant="admin" />)
    expect(screen.getByText('Дашборд')).toBeInTheDocument()
    expect(screen.getByText('Аналитика')).toBeInTheDocument()
    expect(screen.getByText('Юзеры')).toBeInTheDocument()
    expect(screen.getByText('Записи')).toBeInTheDocument()
    expect(screen.getByText('Ещё')).toBeInTheDocument()
  })

  it('FINANCE variant: only Dashboard + "Ещё" absent (no permitted more items)', () => {
    mockUserRole = 'FINANCE'
    render(<AdminBottomNav variant="admin" />)
    expect(screen.getByText('Дашборд')).toBeInTheDocument()
    expect(screen.queryByText('Аналитика')).not.toBeInTheDocument()
    expect(screen.queryByText('Юзеры')).not.toBeInTheDocument()
  })

  it('Sheet has grouped sections for ADMIN: items + separator + "Сессия" + Выйти', async () => {
    const user = userEvent.setup()
    render(<AdminBottomNav variant="admin" />)

    await user.click(screen.getByText('Ещё'))

    expect(screen.getByText('Платежи')).toBeInTheDocument()
    expect(screen.getByText('Выплаты')).toBeInTheDocument()
    expect(screen.getByText('Аудит')).toBeInTheDocument()
    expect(screen.getByText('Поддержка')).toBeInTheDocument()
    expect(screen.getByText('Сессия')).toBeInTheDocument()
    expect(screen.getByText('Выйти')).toBeInTheDocument()
  })

  it('active tab has aria-current="page"', () => {
    mockPathname = '/admin/analytics'
    render(<AdminBottomNav variant="admin" />)

    const analyticsLink = screen.getByText('Аналитика').closest('a')
    expect(analyticsLink).toHaveAttribute('aria-current', 'page')

    const dashboardLink = screen.getByText('Дашборд').closest('a')
    expect(dashboardLink).not.toHaveAttribute('aria-current')
  })

  it('SUPPORT variant: primary tabs filtered by permission, no "Ещё"', () => {
    mockPathname = '/support'
    mockUserRole = 'SUPPORT'
    render(<AdminBottomNav variant="support" />)

    expect(screen.getByText('Дашборд')).toBeInTheDocument()
    expect(screen.getByText('Записи')).toBeInTheDocument()
    expect(screen.getByText('Юзеры')).toBeInTheDocument()
    expect(screen.getByText('Тикеты')).toBeInTheDocument()
    expect(screen.getByText('Выплаты')).toBeInTheDocument()
    expect(screen.queryByText('Ещё')).not.toBeInTheDocument()
  })
})
