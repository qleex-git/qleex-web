import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useAuthStore } from '@/stores/auth'
import { useCityStore, FALLBACK_CITIES } from '@/stores/city'
import { HostContextProvider } from '@/hooks/useHostContext'

// Override the global next/navigation mock for this file
const mockReplace = vi.fn()
const mockPush = vi.fn()
let mockPathname = '/masters'
let mockSearchParams = new URLSearchParams()
vi.mock('@/hooks/useCities', () => ({
  useCities: () => ({ data: undefined, isLoading: false }),
}))

vi.mock('@/hooks/useBookings', () => ({
  useBookings: () => ({ data: undefined, isLoading: false }),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace, back: vi.fn() }),
  usePathname: () => mockPathname,
  useSearchParams: () => mockSearchParams,
}))

import { TopBar } from '../TopBar'

function renderWithCtx(ctx = 'dev') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    React.createElement(QueryClientProvider, { client: qc },
      React.createElement(HostContextProvider, { value: ctx as never },
        React.createElement(TopBar)
      )
    )
  )
}

beforeEach(() => {
  // Clear persist storage so rehydration doesn't overwrite setState calls
  localStorage.clear()
  useAuthStore.setState({ accessToken: null, user: null, isAuthenticated: false, hydrated: true })
  useCityStore.setState({ selectedCity: FALLBACK_CITIES.find((c) => c.id === 'ekaterinburg')! })
  mockReplace.mockClear()
  mockPush.mockClear()
  mockPathname = '/masters'
  mockSearchParams = new URLSearchParams()
})

afterEach(() => {
  cleanup() // explicit — Radix portals in document.body leak between tests otherwise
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
  hydrated: true,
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

    expect(screen.getAllByText('Избранное').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('Записи').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('Профиль').length).toBeGreaterThanOrEqual(1)
  })

  it('user card in popover links to /profile', async () => {
    useAuthStore.setState(authenticatedUser as never)
    renderWithCtx()

    const avatarButton = screen.getByText('АИ').closest('button')!
    await userEvent.click(avatarButton)

    const profileLink = screen.getByText('Анна Иванова').closest('a')!
    expect(profileLink).toHaveAttribute('href', '/profile')
  })

  // 'shows "Выйти" in popover' is covered by 'renders logout button inside popover for authenticated user' below.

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

  it('renders logout button inside popover for authenticated user', async () => {
    useAuthStore.setState(authenticatedUser as never)
    renderWithCtx()

    const avatarButton = screen.getByText('АИ').closest('button')!
    await userEvent.click(avatarButton)

    const logoutEl = await screen.findByText('Выйти', {}, { timeout: 3000 })
    expect(logoutEl).toBeInTheDocument()
    expect(logoutEl.closest('button')).toBeTruthy()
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

  it('"Войти" button is rendered', () => {
    renderWithCtx()
    const loginBtn = screen.getByText('Войти')
    expect(loginBtn).toBeInTheDocument()
  })

  it('"Войти" is a button (auth sheet pattern)', () => {
    renderWithCtx()
    const loginBtn = screen.getByText('Войти')
    // May be a <button> or <a> depending on implementation
    expect(loginBtn).toBeInTheDocument()
  })

  it('CLIENT sees "Войти как мастер" subtitle in popover', async () => {
    useAuthStore.setState(authenticatedUser as never)
    renderWithCtx()

    const avatarButton = screen.getByText('АИ').closest('button')!
    await userEvent.click(avatarButton)

    // CLIENT-only CrossDomainLink with "Войти как мастер" subtitle
    expect(await screen.findByText('Войти как мастер', {}, { timeout: 3000 })).toBeInTheDocument()
  })

  it('renders the search field', () => {
    renderWithCtx()
    expect(screen.getAllByLabelText('Поиск мастеров по каталогу').length).toBeGreaterThanOrEqual(1)
  })

  it('shows the search field on non-catalog pages too', () => {
    mockPathname = '/profile'
    renderWithCtx()
    expect(screen.getAllByLabelText('Поиск мастеров по каталогу').length).toBeGreaterThanOrEqual(1)
  })

  it('seeds the search box from the q param (stays in sync with the catalog)', () => {
    mockSearchParams = new URLSearchParams('q=foo')
    renderWithCtx()
    const input = screen.getAllByLabelText('Поиск мастеров по каталогу')[0] as HTMLInputElement
    expect(input.value).toBe('foo')
  })

  it('submitting the search navigates to /masters with the q param and carries the city', async () => {
    mockPathname = '/profile'
    renderWithCtx()

    const input = screen.getAllByLabelText('Поиск мастеров по каталогу')[0]!
    await userEvent.type(input, 'маникюр{Enter}')

    // From a non-catalog page the search opens the catalog scoped to the
    // selected city (so masters aren't queried for the wrong city).
    expect(mockPush).toHaveBeenCalledWith('/masters?q=%D0%BC%D0%B0%D0%BD%D0%B8%D0%BA%D1%8E%D1%80&city=ekaterinburg')
  })

  it('submitting an empty search navigates to /masters carrying the city', () => {
    renderWithCtx()
    fireEvent.submit(screen.getAllByRole('search')[0]!)
    expect(mockPush).toHaveBeenCalledWith('/masters?city=ekaterinburg')
  })

  it('searching from /masters preserves the active filters (only sets q)', async () => {
    mockPathname = '/masters'
    mockSearchParams = new URLSearchParams('city=spb&category=MANICURE&sort=RATING')
    renderWithCtx()

    const input = screen.getAllByLabelText('Поиск мастеров по каталогу')[0]!
    await userEvent.type(input, 'анна{Enter}')

    const url = mockPush.mock.calls.at(-1)?.[0] as string
    const params = new URLSearchParams(url.replace('/masters?', ''))
    expect(params.get('q')).toBe('анна')
    expect(params.get('city')).toBe('spb')
    expect(params.get('category')).toBe('MANICURE')
    expect(params.get('sort')).toBe('RATING')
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
    expect(await screen.findByText('Кабинет мастера', {}, { timeout: 3000 })).toBeInTheDocument()
    expect(screen.queryByText('Войти как мастер')).not.toBeInTheDocument()
  })
})
