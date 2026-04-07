import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { HostContextProvider } from '@/hooks/useHostContext'

const mockReplace = vi.fn()
let mockPathname = '/master/dashboard'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: mockReplace, back: vi.fn() }),
  usePathname: () => mockPathname,
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({ logout: vi.fn() }),
}))

import { MasterSidebar } from '../MasterSidebar'

function renderWithCtx(ctx = 'dev') {
  mockPathname = ctx === 'dev' ? '/master/dashboard' : '/dashboard'
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    React.createElement(QueryClientProvider, { client: qc },
      React.createElement(HostContextProvider, { value: ctx as never },
        React.createElement(MasterSidebar)
      )
    )
  )
}

beforeEach(() => {
  mockReplace.mockClear()
})

describe('MasterSidebar', () => {
  it('renders all nav items', () => {
    renderWithCtx()

    expect(screen.getByText('Дашборд')).toBeInTheDocument()
    expect(screen.getByText('Записи')).toBeInTheDocument()
    expect(screen.getByText('Профиль')).toBeInTheDocument()
    expect(screen.getByText('Услуги')).toBeInTheDocument()
    expect(screen.getByText('Расписание')).toBeInTheDocument()
    expect(screen.getByText('Портфолио')).toBeInTheDocument()
    expect(screen.getByText('Отзывы')).toBeInTheDocument()
    expect(screen.getByText('Клиенты')).toBeInTheDocument()
    expect(screen.getByText('Аналитика')).toBeInTheDocument()
  })

  it('renders "Выйти" button', () => {
    renderWithCtx()

    expect(screen.getByText('Выйти')).toBeInTheDocument()
  })

  it('renders "Qleex" logo text and "Мастер" label', () => {
    renderWithCtx()

    expect(screen.getByText('Qleex')).toBeInTheDocument()
    expect(screen.getByText('Мастер')).toBeInTheDocument()
  })

  it('dev: Дашборд href = /master/dashboard', () => {
    renderWithCtx('dev')

    const dashLink = screen.getByText('Дашборд').closest('a')!
    expect(dashLink).toHaveAttribute('href', '/master/dashboard')
  })

  it('master: Дашборд href = /dashboard', () => {
    renderWithCtx('master')

    const dashLink = screen.getByText('Дашборд').closest('a')!
    expect(dashLink).toHaveAttribute('href', '/dashboard')
  })

  it('renders "Каталог" link', () => {
    renderWithCtx()

    expect(screen.getByText('Каталог')).toBeInTheDocument()
  })

  it('logout calls router.replace(/auth)', async () => {
    // Need real store for logout test
    vi.resetModules()
    // Re-render with actual click
    renderWithCtx()
    const logoutBtn = screen.getByText('Выйти')
    await userEvent.click(logoutBtn)
    expect(mockReplace).toHaveBeenCalledWith('/auth')
  })
})
