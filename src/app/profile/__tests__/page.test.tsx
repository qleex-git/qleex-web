import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'

vi.mock('@/hooks/useRequireAuth', () => ({ useRequireAuth: vi.fn() }))
vi.mock('@/stores/auth', () => ({ useAuthStore: vi.fn() }))

import ProfilePage from '../page'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { useAuthStore } from '@/stores/auth'

const mockUseRequireAuth = vi.mocked(useRequireAuth)
const mockUseAuthStore = vi.mocked(useAuthStore)

beforeEach(() => vi.clearAllMocks())

describe('ProfilePage', () => {
  it('returns null when not authenticated', () => {
    mockUseRequireAuth.mockReturnValue(false)
    mockUseAuthStore.mockReturnValue({ user: null, logout: vi.fn(), hydrated: true } as never)

    const { container } = render(<ProfilePage />)

    expect(container.innerHTML).toBe('')
  })

  it('displays user name', () => {
    mockUseRequireAuth.mockReturnValue(true)
    mockUseAuthStore.mockReturnValue({ user: { name: 'Иван', role: 'CLIENT', phone: '+79991234567' }, logout: vi.fn(), hydrated: true } as never)

    render(<ProfilePage />)

    expect(screen.getByText('Иван')).toBeInTheDocument()
  })

  it('shows role badge "Клиент" for CLIENT role', () => {
    mockUseRequireAuth.mockReturnValue(true)
    mockUseAuthStore.mockReturnValue({ user: { name: 'Иван', role: 'CLIENT', phone: '+79991234567' }, logout: vi.fn(), hydrated: true } as never)

    render(<ProfilePage />)

    expect(screen.getByText('Клиент')).toBeInTheDocument()
  })

  it('shows "Кабинет мастера" link for MASTER role', () => {
    mockUseRequireAuth.mockReturnValue(true)
    mockUseAuthStore.mockReturnValue({ user: { name: 'Анна', role: 'MASTER' }, logout: vi.fn(), hydrated: true } as never)

    render(<ProfilePage />)

    expect(screen.getByText('Кабинет мастера')).toBeInTheDocument()
  })

  it('renders "Выйти" button', () => {
    mockUseRequireAuth.mockReturnValue(true)
    mockUseAuthStore.mockReturnValue({ user: { name: 'Иван', role: 'CLIENT', phone: '+79991234567' }, logout: vi.fn(), hydrated: true } as never)

    render(<ProfilePage />)

    expect(screen.getByText('Выйти')).toBeInTheDocument()
  })
})
