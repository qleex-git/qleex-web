import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import React from 'react'

vi.mock('@/lib/auth-session', () => ({
  refreshSession: vi.fn(),
  subscribeToTokenBroadcast: vi.fn(() => () => {}),
  // Imported by the auth store's logout(); keep it a no-op resolver.
  destroySession: vi.fn(() => Promise.resolve()),
  createSession: vi.fn(() => Promise.resolve()),
}))
vi.mock('@/lib/api/auth', () => ({
  authApi: { whoami: vi.fn() },
}))

vi.mock('@/components/consent/ConsentProvider', () => ({
  ConsentProvider: ({ children }: { children: React.ReactNode }) => <div data-testid="consent-provider">{children}</div>,
}))
vi.mock('@/components/consent/ConsentGatedAnalytics', () => ({
  ConsentGatedAnalytics: ({ children }: { children: React.ReactNode }) => <div data-testid="consent-gated">{children}</div>,
}))
vi.mock('@/components/consent/ConsentBanner', () => ({
  ConsentBanner: () => <div data-testid="consent-banner" />,
}))
vi.mock('@/components/shared/MotionProvider', () => ({
  MotionProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}))
vi.mock('@/components/auth/AuthSheetHost', () => ({
  AuthSheetHost: () => <div data-testid="auth-sheet-host" />,
}))
vi.mock('@/hooks/useHostContext', () => ({
  HostContextProvider: ({ children }: { children: React.ReactNode; value: string }) => <>{children}</>,
}))
vi.mock('@/lib/sw-register', () => ({
  registerServiceWorker: vi.fn(),
}))
vi.mock('next-themes', () => ({
  ThemeProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useTheme: () => ({ theme: 'light', setTheme: vi.fn() }),
}))

import { Providers } from '../Providers'
import { useAuthStore } from '@/stores/auth'
import { refreshSession } from '@/lib/auth-session'
import { authApi } from '@/lib/api/auth'

const mockedRefresh = vi.mocked(refreshSession)
const mockedWhoami = vi.mocked(authApi.whoami)

describe('Providers', () => {
  it('renders children', () => {
    render(<Providers>Hello World</Providers>)
    expect(screen.getByText('Hello World')).toBeInTheDocument()
  })

  it('renders AuthSheetHost', () => {
    render(<Providers>Content</Providers>)
    expect(screen.getByTestId('auth-sheet-host')).toBeInTheDocument()
  })

  it('wraps client host with ConsentProvider', () => {
    render(<Providers hostContext="client">Content</Providers>)
    expect(screen.getByTestId('consent-provider')).toBeInTheDocument()
    expect(screen.getByTestId('consent-gated')).toBeInTheDocument()
    expect(screen.getByTestId('consent-banner')).toBeInTheDocument()
  })

  it('skips ConsentProvider for master host', () => {
    render(<Providers hostContext="master">Content</Providers>)
    expect(screen.queryByTestId('consent-provider')).not.toBeInTheDocument()
    expect(screen.queryByTestId('consent-gated')).not.toBeInTheDocument()
    expect(screen.queryByTestId('consent-banner')).not.toBeInTheDocument()
  })

  it('treats dev hostContext as client (shows consent)', () => {
    render(<Providers hostContext="dev">Content</Providers>)
    expect(screen.getByTestId('consent-provider')).toBeInTheDocument()
  })
})

describe('Providers — on-load silent refresh', () => {
  const fakeUser = { id: 'u1' } as unknown as NonNullable<
    ReturnType<typeof useAuthStore.getState>['user']
  >

  beforeEach(() => {
    mockedRefresh.mockReset()
    mockedWhoami.mockReset()
    // Persisted user, no AT in memory — the reload state that triggers the
    // silent refresh bootstrap.
    useAuthStore.setState({
      user: fakeUser,
      accessToken: null,
      hydrated: true,
      refreshing: false,
      isAuthenticated: true,
    })
  })

  it('restores the AT and revalidates the user via whoami', async () => {
    mockedRefresh.mockResolvedValue({ accessToken: 'AT-restored' })
    const freshUser = { id: 'u1', name: 'Fresh' } as unknown as typeof fakeUser
    mockedWhoami.mockResolvedValue({ data: { data: freshUser } } as never)

    render(<Providers hostContext="dev">Content</Providers>)

    await waitFor(() => expect(useAuthStore.getState().accessToken).toBe('AT-restored'))
    expect(mockedWhoami).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(useAuthStore.getState().user).toEqual(freshUser))
    await waitFor(() => expect(useAuthStore.getState().refreshing).toBe(false))
  })

  it('flips refreshing true during the bootstrap and false after it settles', async () => {
    let resolveRefresh: (r: { accessToken: string } | null) => void = () => {}
    mockedRefresh.mockReturnValue(
      new Promise((resolve) => {
        resolveRefresh = resolve
      }),
    )
    mockedWhoami.mockResolvedValue({ data: { data: fakeUser } } as never)

    render(<Providers hostContext="dev">Content</Providers>)

    await waitFor(() => expect(useAuthStore.getState().refreshing).toBe(true))
    resolveRefresh({ accessToken: 'AT' })
    await waitFor(() => expect(useAuthStore.getState().refreshing).toBe(false))
  })

  it('logs out when the silent refresh returns null (RT expired)', async () => {
    mockedRefresh.mockResolvedValue(null)
    render(<Providers hostContext="dev">Content</Providers>)
    await waitFor(() => expect(useAuthStore.getState().user).toBeNull())
    expect(useAuthStore.getState().accessToken).toBeNull()
    expect(useAuthStore.getState().refreshing).toBe(false)
    expect(mockedWhoami).not.toHaveBeenCalled()
  })
})
