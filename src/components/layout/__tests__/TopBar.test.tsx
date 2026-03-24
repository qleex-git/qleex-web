import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { useAuthStore } from '@/stores/auth'
import { useCityStore, FALLBACK_CITIES } from '@/stores/city'
import { HostContextProvider } from '@/hooks/useHostContext'

// Override the global next/navigation mock for this file
const mockReplace = vi.fn()
let mockSearchParams = new URLSearchParams()
vi.mock('@/hooks/useCities', () => ({
  useCities: () => ({ data: undefined, isLoading: false }),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: mockReplace, back: vi.fn() }),
  usePathname: () => '/masters',
  useSearchParams: () => mockSearchParams,
}))

import { TopBar } from '../TopBar'

function renderWithCtx(ctx = 'dev') {
  return render(
    React.createElement(HostContextProvider, { value: ctx as never },
      React.createElement(TopBar)
    )
  )
}

beforeEach(() => {
  useAuthStore.setState({ accessToken: null, refreshToken: null, user: null, isAuthenticated: false })
  useCityStore.setState({ selectedCity: FALLBACK_CITIES.find((c) => c.id === 'ekaterinburg')! })
  mockReplace.mockClear()
  mockSearchParams = new URLSearchParams()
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
    renderWithCtx()
    expect(screen.getByText('Qleex')).toBeInTheDocument()
  })

  it('renders city name', () => {
    renderWithCtx()
    expect(screen.getByText('Екатеринбург')).toBeInTheDocument()
  })

  it('shows "Войти" button when not authenticated', () => {
    renderWithCtx()
    expect(screen.getByText('Войти')).toBeInTheDocument()
  })

  it('shows avatar when authenticated', () => {
    useAuthStore.setState(authenticatedUser as never)
    renderWithCtx()
    expect(screen.getByText('АИ')).toBeInTheDocument()
  })

  it('opens popover with user info on avatar click', async () => {
    useAuthStore.setState(authenticatedUser as never)
    renderWithCtx()

    const avatarButton = screen.getByText('АИ').closest('button')!
    await userEvent.click(avatarButton)

    expect(screen.getByText('Анна Иванова')).toBeInTheDocument()
    expect(screen.getByText('+7 900 123-45-67')).toBeInTheDocument()
  })

  it('shows navigation items in popover', async () => {
    useAuthStore.setState(authenticatedUser as never)
    renderWithCtx()

    const avatarButton = screen.getByText('АИ').closest('button')!
    await userEvent.click(avatarButton)

    expect(screen.getByText('Мастера')).toBeInTheDocument()
    expect(screen.getByText('Записи')).toBeInTheDocument()
  })

  it('user card in popover links to /profile', async () => {
    useAuthStore.setState(authenticatedUser as never)
    renderWithCtx()

    const avatarButton = screen.getByText('АИ').closest('button')!
    await userEvent.click(avatarButton)

    const profileLink = screen.getByText('Анна Иванова').closest('a')!
    expect(profileLink).toHaveAttribute('href', '/profile')
  })

  it('shows "Выйти" in popover', async () => {
    useAuthStore.setState(authenticatedUser as never)
    renderWithCtx()

    const avatarButton = screen.getByText('АИ').closest('button')!
    await userEvent.click(avatarButton)

    expect(screen.getByText('Выйти')).toBeInTheDocument()
  })

  it('shows "Кабинет мастера" for MASTER role', async () => {
    useAuthStore.setState({
      ...authenticatedUser,
      user: { ...testUser, role: 'MASTER' },
    } as never)
    renderWithCtx()

    const avatarButton = screen.getByText('АИ').closest('button')!
    await userEvent.click(avatarButton)

    expect(screen.getByText('Кабинет мастера')).toBeInTheDocument()
  })

  it('calls logout and redirects on "Выйти" click', async () => {
    useAuthStore.setState(authenticatedUser as never)
    renderWithCtx()

    const avatarButton = screen.getByText('АИ').closest('button')!
    await userEvent.click(avatarButton)
    await userEvent.click(screen.getByText('Выйти'))

    expect(useAuthStore.getState().isAuthenticated).toBe(false)
    expect(mockReplace).toHaveBeenCalledWith('/')
  })

  it('"Кабинет мастера" links to /master/dashboard in dev', async () => {
    useAuthStore.setState({
      ...authenticatedUser,
      user: { ...testUser, role: 'MASTER' },
    } as never)
    renderWithCtx('dev')

    const avatarButton = screen.getByText('АИ').closest('button')!
    await userEvent.click(avatarButton)

    const masterLink = screen.getByText('Кабинет мастера').closest('a')!
    expect(masterLink).toHaveAttribute('href', '/master/dashboard')
  })

  it('"Войти" href includes returnTo with pathname', () => {
    renderWithCtx()
    const loginLink = screen.getByText('Войти').closest('a')!
    expect(loginLink).toHaveAttribute('href', '/auth?returnTo=%2Fmasters')
  })

  it('"Войти" preserves query params in returnTo', () => {
    mockSearchParams = new URLSearchParams('tab=reviews')
    renderWithCtx()
    const loginLink = screen.getByText('Войти').closest('a')!
    expect(loginLink).toHaveAttribute('href', '/auth?returnTo=%2Fmasters%3Ftab%3Dreviews')
  })

  it('CLIENT sees "Кабинет мастера" with orange styling and subtitle', async () => {
    useAuthStore.setState(authenticatedUser as never)
    renderWithCtx()

    const avatarButton = screen.getByText('АИ').closest('button')!
    await userEvent.click(avatarButton)

    const masterLinks = screen.getAllByText('Кабинет мастера')
    // CLIENT has the orange-styled link
    const clientLink = masterLinks.find(el => {
      const link = el.closest('a')
      return link?.className.includes('text-orange')
    })
    expect(clientLink).toBeDefined()
    expect(screen.getByText('Войти как мастер')).toBeInTheDocument()
  })

  it('MASTER does not see duplicate "Кабинет мастера" orange link', async () => {
    useAuthStore.setState({
      ...authenticatedUser,
      user: { ...testUser, role: 'MASTER' },
    } as never)
    renderWithCtx()

    const avatarButton = screen.getByText('АИ').closest('button')!
    await userEvent.click(avatarButton)

    // MASTER sees regular "Кабинет мастера" but not the orange CLIENT one
    expect(screen.getByText('Кабинет мастера')).toBeInTheDocument()
    expect(screen.queryByText('Войти как мастер')).not.toBeInTheDocument()
  })
})
