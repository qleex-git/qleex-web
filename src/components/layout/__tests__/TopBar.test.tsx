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
  useAuthStore.setState({ accessToken: null, refreshToken: null, user: null, isAuthenticated: false })
  useCityStore.setState({ selectedCity: CITIES.find((c) => c.id === 'ekaterinburg')! })
  mockReplace.mockClear()
})

const testUser = {
  id: '1',
  name: 'Анна Иванова',
  phone: '+7 900 123-45-67',
  role: 'CLIENT',
  status: 'ACTIVE',
  createdAt: '2024-01-01',
}

const authenticatedUser = {
  accessToken: 'token',
  isAuthenticated: true,
  user: testUser,
}

describe('TopBar', () => {
  it('renders Qleex logo', () => {
    render(<TopBar />)
    expect(screen.getByText('Qleex')).toBeInTheDocument()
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
    useAuthStore.setState(authenticatedUser as never)
    render(<TopBar />)
    expect(screen.getByText('АИ')).toBeInTheDocument()
  })

  it('opens popover with user info on avatar click', async () => {
    useAuthStore.setState(authenticatedUser as never)
    render(<TopBar />)

    const avatarButton = screen.getByText('АИ').closest('button')!
    await userEvent.click(avatarButton)

    expect(screen.getByText('Анна Иванова')).toBeInTheDocument()
    expect(screen.getByText('+7 900 123-45-67')).toBeInTheDocument()
  })

  it('shows navigation items in popover', async () => {
    useAuthStore.setState(authenticatedUser as never)
    render(<TopBar />)

    const avatarButton = screen.getByText('АИ').closest('button')!
    await userEvent.click(avatarButton)

    expect(screen.getByText('Мастера')).toBeInTheDocument()
    expect(screen.getByText('Записи')).toBeInTheDocument()
  })

  it('user card in popover links to /profile', async () => {
    useAuthStore.setState(authenticatedUser as never)
    render(<TopBar />)

    const avatarButton = screen.getByText('АИ').closest('button')!
    await userEvent.click(avatarButton)

    const profileLink = screen.getByText('Анна Иванова').closest('a')!
    expect(profileLink).toHaveAttribute('href', '/profile')
  })

  it('shows "Выйти" in popover', async () => {
    useAuthStore.setState(authenticatedUser as never)
    render(<TopBar />)

    const avatarButton = screen.getByText('АИ').closest('button')!
    await userEvent.click(avatarButton)

    expect(screen.getByText('Выйти')).toBeInTheDocument()
  })

  it('shows "Кабинет мастера" for MASTER role', async () => {
    useAuthStore.setState({
      ...authenticatedUser,
      user: { ...testUser, role: 'MASTER' },
    } as never)
    render(<TopBar />)

    const avatarButton = screen.getByText('АИ').closest('button')!
    await userEvent.click(avatarButton)

    expect(screen.getByText('Кабинет мастера')).toBeInTheDocument()
  })

  it('calls logout and redirects on "Выйти" click', async () => {
    useAuthStore.setState(authenticatedUser as never)
    render(<TopBar />)

    const avatarButton = screen.getByText('АИ').closest('button')!
    await userEvent.click(avatarButton)
    await userEvent.click(screen.getByText('Выйти'))

    expect(useAuthStore.getState().isAuthenticated).toBe(false)
    expect(mockReplace).toHaveBeenCalledWith('/')
  })
})
