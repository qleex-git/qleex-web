import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { HostContextProvider } from '@/hooks/useHostContext'

const mockReplace = vi.fn()
const mockLogout = vi.fn()

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: mockReplace, back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/admin',
}))

// Sidebar polls pending-counts for the "needs attention" badges — stub it so no real request fires.
vi.mock('@/lib/admin-api', () => ({
  adminApi: {
    pendingCounts: vi.fn().mockResolvedValue({
      data: { data: { moderationPending: 0, addressesNeedingVerification: 0, portfolioPending: 0 } },
    }),
  },
}))

let mockUserRole = 'ADMIN'

vi.mock('@/lib/payments-enabled', () => ({
  isPaymentsEnabled: () => true,
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: (...args: unknown[]) => {
    const state = { user: { role: mockUserRole }, logout: mockLogout }
    const selector = args[0] as ((s: typeof state) => unknown) | undefined
    return selector ? selector(state) : state
  },
}))

import { AdminSidebar } from '../AdminSidebar'

function renderWithCtx(variant: 'admin' | 'support' = 'admin', ctx = 'dev') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    React.createElement(QueryClientProvider, { client: qc },
      React.createElement(HostContextProvider, { value: ctx as never },
        React.createElement(AdminSidebar, { variant })
      )
    )
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  mockUserRole = 'ADMIN'
})

describe('AdminSidebar', () => {
  it('ADMIN sees the core nav items for admin variant', () => {
    renderWithCtx('admin')
    expect(screen.getByText('Дашборд')).toBeInTheDocument()
    expect(screen.getByText('Аналитика')).toBeInTheDocument()
    expect(screen.getByText('Пользователи')).toBeInTheDocument()
    expect(screen.getByText('Записи')).toBeInTheDocument()
    expect(screen.getByText('Платежи')).toBeInTheDocument()
    expect(screen.getByText('Выплаты')).toBeInTheDocument()
    expect(screen.getByText('Модерация')).toBeInTheDocument()
    expect(screen.getByText('Аудит')).toBeInTheDocument()
    // Portfolio + addresses tabs were folded into /users/[id]; replaced by the shortcut.
    expect(screen.queryByText('Портфолио')).not.toBeInTheDocument()
    expect(screen.getByText('Требуют внимания')).toBeInTheDocument()
  })

  it('SUPER_ADMIN sees the core nav items', () => {
    mockUserRole = 'SUPER_ADMIN'
    renderWithCtx('admin')
    expect(screen.getByText('Аналитика')).toBeInTheDocument()
    expect(screen.getByText('Платежи')).toBeInTheDocument()
    expect(screen.getByText('Выплаты')).toBeInTheDocument()
    expect(screen.getByText('Аудит')).toBeInTheDocument()
    expect(screen.queryByText('Портфолио')).not.toBeInTheDocument()
  })

  it('FINANCE sees Платежи+Выплаты but not Analytics, Users, Bookings, Portfolio, Audit', () => {
    mockUserRole = 'FINANCE'
    renderWithCtx('admin')
    expect(screen.getByText('Дашборд')).toBeInTheDocument()
    expect(screen.getByText('Платежи')).toBeInTheDocument()
    expect(screen.getByText('Выплаты')).toBeInTheDocument()
    expect(screen.queryByText('Аналитика')).not.toBeInTheDocument()
    expect(screen.queryByText('Пользователи')).not.toBeInTheDocument()
    expect(screen.queryByText('Записи')).not.toBeInTheDocument()
    expect(screen.queryByText('Портфолио')).not.toBeInTheDocument()
    expect(screen.queryByText('Аудит')).not.toBeInTheDocument()
  })

  it('SUPPORT sees Платежи+Выплаты but not Analytics and Audit', () => {
    mockUserRole = 'SUPPORT'
    renderWithCtx('admin')
    expect(screen.getByText('Дашборд')).toBeInTheDocument()
    expect(screen.getByText('Пользователи')).toBeInTheDocument()
    expect(screen.getByText('Записи')).toBeInTheDocument()
    expect(screen.getByText('Платежи')).toBeInTheDocument()
    expect(screen.getByText('Выплаты')).toBeInTheDocument()
    expect(screen.queryByText('Аналитика')).not.toBeInTheDocument()
    expect(screen.queryByText('Аудит')).not.toBeInTheDocument()
  })

  it('renders support variant nav items with Выплаты', () => {
    mockUserRole = 'SUPPORT'
    renderWithCtx('support')
    expect(screen.getByText('Дашборд')).toBeInTheDocument()
    expect(screen.getByText('Записи')).toBeInTheDocument()
    expect(screen.getByText('Пользователи')).toBeInTheDocument()
    expect(screen.getByText('Тикеты')).toBeInTheDocument()
    expect(screen.getByText('Выплаты')).toBeInTheDocument()
    expect(screen.queryByText('Аналитика')).not.toBeInTheDocument()
    expect(screen.queryByText('Аудит')).not.toBeInTheDocument()
  })

  it('renders Qleex logo and badge', () => {
    renderWithCtx('admin')
    expect(screen.getByText('Qleex')).toBeInTheDocument()
    expect(screen.getByText('Admin')).toBeInTheDocument()
  })

  it('renders Support badge for support variant', () => {
    renderWithCtx('support')
    expect(screen.getByText('Support')).toBeInTheDocument()
  })

  it('renders Поддержка link only for admin variant', () => {
    const { unmount } = renderWithCtx('admin')
    expect(screen.getByText('Поддержка')).toBeInTheDocument()
    unmount()

    renderWithCtx('support')
    expect(screen.queryByText('Поддержка')).not.toBeInTheDocument()
  })

  it('calls logout and redirects on Выйти click', () => {
    renderWithCtx('admin')
    fireEvent.click(screen.getByText('Выйти'))
    expect(mockLogout).toHaveBeenCalled()
    expect(mockReplace).toHaveBeenCalledWith('/auth')
  })
})
