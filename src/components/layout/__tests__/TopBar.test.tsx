import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { useAuthStore } from '@/stores/auth'
import { useCityStore, CITIES } from '@/stores/city'

// Override the global next/navigation mock for this file
const mockReplace = vi.fn()
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: mockReplace, back: vi.fn() }),
  usePathname: () => '/masters',
  useSearchParams: () => new URLSearchParams(),
}))

import { TopBar } from '../TopBar'

beforeEach(() => {
  useAuthStore.setState({ accessToken: null, refreshToken: null, user: null })
  useCityStore.setState({ selectedCity: CITIES[0] })
  mockReplace.mockClear()
})

describe('TopBar', () => {
  it('renders Qlee logo', () => {
    render(<TopBar />)
    expect(screen.getByText('Qlee')).toBeInTheDocument()
  })

  it('renders city name', () => {
    render(<TopBar />)
    expect(screen.getByText('Екатеринбург')).toBeInTheDocument()
  })

  it('shows "Войти" button when not authenticated', () => {
    render(<TopBar />)
    expect(screen.getByText('Войти')).toBeInTheDocument()
  })

  it('shows avatar when authenticated', () => {
    useAuthStore.setState({
      accessToken: 'token',
      isAuthenticated: true,
      user: {
        id: '1',
        name: 'Анна Иванова',
        role: 'CLIENT',
        status: 'ACTIVE',
        createdAt: '2024-01-01',
      },
    } as never)
    render(<TopBar />)
    expect(screen.getByText('АИ')).toBeInTheDocument()
  })
})
