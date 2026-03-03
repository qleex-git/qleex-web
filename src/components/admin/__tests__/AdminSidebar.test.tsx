import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'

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

beforeEach(() => vi.clearAllMocks())

describe('AdminSidebar', () => {
  it('renders 5 nav items for admin variant', () => {
    render(<AdminSidebar variant="admin" />)
    expect(screen.getByText('Дашборд')).toBeInTheDocument()
    expect(screen.getByText('Аналитика')).toBeInTheDocument()
    expect(screen.getByText('Пользователи')).toBeInTheDocument()
    expect(screen.getByText('Записи')).toBeInTheDocument()
    expect(screen.getByText('Аудит')).toBeInTheDocument()
  })

  it('renders 3 nav items for support variant', () => {
    render(<AdminSidebar variant="support" />)
    expect(screen.getByText('Дашборд')).toBeInTheDocument()
    expect(screen.getByText('Записи')).toBeInTheDocument()
    expect(screen.getByText('Пользователи')).toBeInTheDocument()
    expect(screen.queryByText('Аналитика')).not.toBeInTheDocument()
    expect(screen.queryByText('Аудит')).not.toBeInTheDocument()
  })

  it('renders Qleex logo and badge', () => {
    render(<AdminSidebar variant="admin" />)
    expect(screen.getByText('Qleex')).toBeInTheDocument()
    expect(screen.getByText('Admin')).toBeInTheDocument()
  })

  it('renders Support badge for support variant', () => {
    render(<AdminSidebar variant="support" />)
    expect(screen.getByText('Support')).toBeInTheDocument()
  })

  it('renders Поддержка link only for admin variant', () => {
    const { unmount } = render(<AdminSidebar variant="admin" />)
    expect(screen.getByText('Поддержка')).toBeInTheDocument()
    unmount()

    render(<AdminSidebar variant="support" />)
    expect(screen.queryByText('Поддержка')).not.toBeInTheDocument()
  })

  it('calls logout and redirects on Выйти click', () => {
    render(<AdminSidebar variant="admin" />)
    fireEvent.click(screen.getByText('Выйти'))
    expect(mockLogout).toHaveBeenCalled()
    expect(mockReplace).toHaveBeenCalledWith('/')
  })
})
