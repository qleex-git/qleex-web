import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'
import { useAuthStore } from '@/stores/auth'
import { HostContextProvider } from '@/hooks/useHostContext'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => '/masters',
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock('@/hooks/useNotifications', () => ({
  useUnreadCount: () => ({ data: 3 }),
  UNREAD_KEY: ['notifications', 'unread-count'],
}))

import { BottomNav } from '../BottomNav'

function renderWithCtx(ctx = 'dev') {
  return render(
    React.createElement(HostContextProvider, { value: ctx as never },
      React.createElement(BottomNav)
    )
  )
}

beforeEach(() => {
  useAuthStore.setState({ accessToken: null, refreshToken: null, user: null, isAuthenticated: false } as never)
})

describe('BottomNav', () => {
  it('renders all 5 nav items including favorites and bell', () => {
    renderWithCtx()
    expect(screen.getByText('Мастера')).toBeInTheDocument()
    expect(screen.getByText('Записи')).toBeInTheDocument()
    expect(screen.getByText('Избранное')).toBeInTheDocument()
    expect(screen.getByText('Уведомления')).toBeInTheDocument()
    expect(screen.getByText('Профиль')).toBeInTheDocument()
  })

  it('shows badge with unread count', () => {
    useAuthStore.setState({ accessToken: 'token', isAuthenticated: true } as never)
    renderWithCtx()
    expect(screen.getByText('3')).toBeInTheDocument()
  })

  it('links to /masters for unauthenticated users', () => {
    renderWithCtx()
    const mastersLink = screen.getByText('Мастера').closest('a')
    expect(mastersLink?.getAttribute('href')).toBe('/masters')
  })

  it('redirects to /auth for protected links when unauthenticated', () => {
    renderWithCtx()
    const bookingsLink = screen.getByText('Записи').closest('a')
    expect(bookingsLink?.getAttribute('href')).toBe('/auth')
    const favoritesLink = screen.getByText('Избранное').closest('a')
    expect(favoritesLink?.getAttribute('href')).toBe('/auth')
  })

  it('links to actual pages when authenticated', () => {
    useAuthStore.setState({ accessToken: 'token', isAuthenticated: true } as never)
    renderWithCtx()
    const bookingsLink = screen.getByText('Записи').closest('a')
    expect(bookingsLink?.getAttribute('href')).toBe('/bookings')
    const profileLink = screen.getByText('Профиль').closest('a')
    expect(profileLink?.getAttribute('href')).toBe('/profile')
  })

  it('renders 5 items on dev ctx', () => {
    renderWithCtx('dev')
    expect(screen.getByText('Мастера')).toBeInTheDocument()
    expect(screen.getByText('Записи')).toBeInTheDocument()
    expect(screen.getByText('Избранное')).toBeInTheDocument()
    expect(screen.getByText('Уведомления')).toBeInTheDocument()
    expect(screen.getByText('Профиль')).toBeInTheDocument()
  })
})
