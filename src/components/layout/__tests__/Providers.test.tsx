import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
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
vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn() }))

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
// ReacceptanceModal fires a legal API call on mount (axios → real 401
// interceptor → refreshSession). Stub it so it can't drive auth-store
// mutations during the silent-refresh tests below.
vi.mock('@/components/legal/ReacceptanceModal', () => ({
  ReacceptanceModal: () => null,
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
import * as Sentry from '@sentry/nextjs'

const mockedRefresh = vi.mocked(refreshSession)
const mockedWhoami = vi.mocked(authApi.whoami)
const mockedCapture = vi.mocked(Sentry.captureException)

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

  // Track + unmount each render explicitly. Providers writes to the auth store
  // imperatively (useAuthStore.getState()...), so a lingering instance whose
  // mocked (un-deduped) refreshSession resolves late could mutate the shared
  // store mid-test. Unmounting before the next test keeps each case hermetic.
  let unmountCurrent: (() => void) | null = null
  const renderProviders = () => {
    const result = render(<Providers hostContext="dev">Content</Providers>)
    unmountCurrent = result.unmount
    return result
  }

  beforeEach(() => {
    mockedRefresh.mockReset()
    mockedWhoami.mockReset()
    mockedCapture.mockReset()
    // Persisted user, no AT in memory, bootstrapPending — the reload state that
    // triggers the silent refresh bootstrap.
    useAuthStore.setState({
      user: fakeUser,
      accessToken: null,
      hydrated: true,
      refreshing: false,
      isAuthenticated: true,
      sessionStatus: 'bootstrapping',
      bootstrapPending: true,
    })
  })

  afterEach(() => {
    unmountCurrent?.()
    unmountCurrent = null
    useAuthStore.setState({
      user: null,
      accessToken: null,
      refreshing: false,
      isAuthenticated: false,
      sessionStatus: 'anonymous',
      bootstrapPending: false,
    })
  })

  it('restores the AT and revalidates the user via whoami', async () => {
    mockedRefresh.mockResolvedValue({ accessToken: 'AT-restored' })
    const freshUser = { id: 'u1', name: 'Fresh' } as unknown as typeof fakeUser
    mockedWhoami.mockResolvedValue({ data: { data: freshUser } } as never)

    renderProviders()

    await waitFor(() => expect(useAuthStore.getState().accessToken).toBe('AT-restored'))
    expect(mockedWhoami).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(useAuthStore.getState().user).toEqual(freshUser))
    await waitFor(() => expect(useAuthStore.getState().refreshing).toBe(false))
  })

  it('revalidates via whoami even when the gate already restored the AT (no redundant refresh)', async () => {
    // Regression guard: the axios request-gate runs from child effects (before
    // this parent effect) and may set the AT first. Keying the bootstrap off the
    // token would skip whoami; keying off bootstrapPending must still revalidate
    // — and reuse the gate's token instead of rotating again.
    useAuthStore.setState({ accessToken: 'gate-at' })
    const freshUser = { id: 'u1', name: 'Revalidated' } as unknown as typeof fakeUser
    mockedWhoami.mockResolvedValue({ data: { data: freshUser } } as never)

    renderProviders()

    await waitFor(() => expect(useAuthStore.getState().user).toEqual(freshUser))
    expect(mockedWhoami).toHaveBeenCalledTimes(1)
    expect(mockedRefresh).not.toHaveBeenCalled() // gate's token reused, no extra rotation
    await waitFor(() => expect(useAuthStore.getState().bootstrapPending).toBe(false))
  })

  it('respects a logout that fires while the bootstrap refresh is in flight', async () => {
    let resolveRefresh: (r: { accessToken: string } | null) => void = () => {}
    mockedRefresh.mockReturnValue(new Promise((resolve) => { resolveRefresh = resolve }))
    mockedWhoami.mockResolvedValue({ data: { data: fakeUser } } as never)

    renderProviders()
    await waitFor(() => expect(useAuthStore.getState().refreshing).toBe(true))

    // User logs out mid-flight (clears bootstrapPending).
    useAuthStore.getState().logout()
    expect(useAuthStore.getState().sessionStatus).toBe('anonymous')

    // Refresh resolves AFTER the logout — must NOT resurrect the session.
    resolveRefresh({ accessToken: 'AT-late' })
    await waitFor(() => expect(useAuthStore.getState().refreshing).toBe(false))
    expect(useAuthStore.getState().accessToken).toBeNull()
    expect(useAuthStore.getState().sessionStatus).toBe('anonymous')
    expect(useAuthStore.getState().user).toBeNull()
    expect(mockedWhoami).not.toHaveBeenCalled()
  })

  it('flips refreshing true during the bootstrap and false after it settles', async () => {
    let resolveRefresh: (r: { accessToken: string } | null) => void = () => {}
    mockedRefresh.mockReturnValue(
      new Promise((resolve) => {
        resolveRefresh = resolve
      }),
    )
    mockedWhoami.mockResolvedValue({ data: { data: fakeUser } } as never)

    renderProviders()

    await waitFor(() => expect(useAuthStore.getState().refreshing).toBe(true))
    resolveRefresh({ accessToken: 'AT' })
    await waitFor(() => expect(useAuthStore.getState().refreshing).toBe(false))
  })

  it('logs out when the silent refresh returns null (RT expired)', async () => {
    mockedRefresh.mockResolvedValue(null)
    renderProviders()
    await waitFor(() => expect(useAuthStore.getState().user).toBeNull())
    expect(useAuthStore.getState().accessToken).toBeNull()
    expect(useAuthStore.getState().refreshing).toBe(false)
    expect(mockedWhoami).not.toHaveBeenCalled()
  })

  it('logs out (and reports) when whoami throws after a successful refresh', async () => {
    mockedRefresh.mockResolvedValue({ accessToken: 'AT' })
    mockedWhoami.mockRejectedValue(new Error('network'))
    renderProviders()
    // Poll for the fully-settled logged-out state — logout() sets all three
    // atomically, so once isAuthenticated is false the rest holds too.
    await waitFor(() => {
      expect(useAuthStore.getState().isAuthenticated).toBe(false)
      expect(useAuthStore.getState().user).toBeNull()
      expect(useAuthStore.getState().accessToken).toBeNull()
      expect(useAuthStore.getState().refreshing).toBe(false)
    })
    expect(mockedCapture).toHaveBeenCalled()
  })

  it('logs out when whoami returns no user after a successful refresh', async () => {
    mockedRefresh.mockResolvedValue({ accessToken: 'AT' })
    mockedWhoami.mockResolvedValue({ data: { data: null } } as never)
    renderProviders()
    await waitFor(() => {
      expect(useAuthStore.getState().isAuthenticated).toBe(false)
      expect(useAuthStore.getState().user).toBeNull()
      expect(useAuthStore.getState().refreshing).toBe(false)
    })
  })
})
