import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'
import { useAuthStore } from '@/stores/auth'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => '/masters',
  useSearchParams: () => new URLSearchParams(),
}))

import { BottomNav } from '../BottomNav'

beforeEach(() => {
  useAuthStore.setState({ accessToken: null, refreshToken: null, user: null })
})

describe('BottomNav', () => {
  it('renders all 3 nav items', () => {
    render(<BottomNav />)
    expect(screen.getByText('Мастера')).toBeInTheDocument()
    expect(screen.getByText('Записи')).toBeInTheDocument()
    expect(screen.getByText('Профиль')).toBeInTheDocument()
  })

  it('links to /masters for unauthenticated users', () => {
    render(<BottomNav />)
    const mastersLink = screen.getByText('Мастера').closest('a')
    expect(mastersLink?.getAttribute('href')).toBe('/masters')
  })

  it('redirects to /auth for protected links when unauthenticated', () => {
    render(<BottomNav />)
    const bookingsLink = screen.getByText('Записи').closest('a')
    expect(bookingsLink?.getAttribute('href')).toBe('/auth')
  })

  it('links to actual pages when authenticated', () => {
    useAuthStore.setState({ accessToken: 'token', isAuthenticated: true } as never)
    render(<BottomNav />)
    const bookingsLink = screen.getByText('Записи').closest('a')
    expect(bookingsLink?.getAttribute('href')).toBe('/bookings')
    const profileLink = screen.getByText('Профиль').closest('a')
    expect(profileLink?.getAttribute('href')).toBe('/profile')
  })
})
