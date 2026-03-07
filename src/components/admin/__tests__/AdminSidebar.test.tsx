import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'
import { HostContextProvider } from '@/hooks/useHostContext'

const mockReplace = vi.fn()
const mockLogout = vi.fn()

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: mockReplace, back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/admin',
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({ logout: mockLogout }),
}))

import { AdminSidebar } from '../AdminSidebar'

function renderWithCtx(variant: 'admin' | 'support' = 'admin', ctx = 'dev') {
  return render(
    React.createElement(HostContextProvider, { value: ctx as never },
      React.createElement(AdminSidebar, { variant })
    )
  )
}

beforeEach(() => vi.clearAllMocks())

describe('AdminSidebar', () => {
  it('renders 6 nav items for admin variant', () => {
    renderWithCtx('admin')
    expect(screen.getByText('Дашборд')).toBeInTheDocument()
    expect(screen.getByText('Аналитика')).toBeInTheDocument()
    expect(screen.getByText('Пользователи')).toBeInTheDocument()
    expect(screen.getByText('Записи')).toBeInTheDocument()
    expect(screen.getByText('Портфолио')).toBeInTheDocument()
    expect(screen.getByText('Аудит')).toBeInTheDocument()
  })

  it('renders 3 nav items for support variant', () => {
    renderWithCtx('support')
    expect(screen.getByText('Дашборд')).toBeInTheDocument()
    expect(screen.getByText('Записи')).toBeInTheDocument()
    expect(screen.getByText('Пользователи')).toBeInTheDocument()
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
