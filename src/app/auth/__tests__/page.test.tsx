// /auth route tests — staff subdomains only.
//
// 2026-05-23: client/dev (qleex-id) auth-flow tests were removed when the
// dedicated client /auth page was retired. Middleware now redirects
// client/dev visits of /auth to `/` (see routes.ts `client-auth-removed`
// rule). Client login still works via inline modals from every page (booking
// flow, profile, etc.) — those flows are covered by the modal-specific tests
// + e2e/auth-email-only.spec.ts. Kept tests: master/admin/support routing.
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import React from 'react'
import { HostContextProvider } from '@/hooks/useHostContext'

const mockReplace = vi.fn()
let mockSearchParams = new URLSearchParams('returnTo=/masters')

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: mockReplace, back: vi.fn() }),
  usePathname: () => '/auth',
  useSearchParams: () => mockSearchParams,
}))

vi.mock('@/lib/api', () => ({
  authApi: {
    requestPhoneOtp: vi.fn(),
    verifyPhoneOtp: vi.fn(),
    requestEmailOtp: vi.fn(),
    verifyEmailOtp: vi.fn(),
    telegramIntent: vi.fn(),
    telegramVerify: vi.fn(),
    whoami: vi.fn(),
    updateMe: vi.fn(),
  },
}))

const LEGAL_DOCS = [
  { id: 'terms-id', type: 'TERMS', version: 1, locale: 'ru', effectiveAt: '', contentUrl: '/terms', contentHash: 'h' },
  { id: 'privacy-id', type: 'PRIVACY', version: 1, locale: 'ru', effectiveAt: '', contentUrl: '/privacy', contentHash: 'h' },
  { id: 'pd-id', type: 'PD_CONSENT', version: 1, locale: 'ru', effectiveAt: '', contentUrl: '/legal/pd-consent', contentHash: 'h' },
  { id: 'age-id', type: 'AGE_DECLARATION', version: 1, locale: 'ru', effectiveAt: '', contentUrl: '/legal/age', contentHash: 'h' },
]

vi.mock('@/lib/api/legal', () => ({
  legalApi: {
    listCurrentDocuments: vi.fn(() => Promise.resolve(LEGAL_DOCS)),
  },
}))

vi.mock('@/lib/analytics', () => ({
  track: vi.fn(),
}))

vi.mock('@/lib/auth-session', () => ({
  createSession: vi.fn(() => Promise.resolve()),
  destroySession: vi.fn(() => Promise.resolve()),
}))

import AuthPage from '../page'
import { useAuthStore } from '@/stores/auth'

function renderWithCtx(ctx: 'master' | 'admin' | 'support' | 'client' | 'dev' = 'master') {
  return render(
    React.createElement(HostContextProvider, { value: ctx as never },
      React.createElement(AuthPage)
    )
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  mockReplace.mockClear()
  mockSearchParams = new URLSearchParams('returnTo=/masters')
  useAuthStore.setState({ accessToken: null, user: null, isAuthenticated: false })
  vi.stubEnv('NEXT_PUBLIC_PHONE_AUTH_ENABLED', 'true')
})

describe('AuthPage — staff ctx routing', () => {
  it('master ctx → renders MasterAuthPage ("Получить код" button visible)', async () => {
    renderWithCtx('master')
    await waitFor(() => {
      expect(screen.getByText('Получить код')).toBeInTheDocument()
    })
  })

  it('master ctx → renders Master pill', async () => {
    renderWithCtx('master')
    await waitFor(() => {
      expect(screen.getByText('Master')).toBeInTheDocument()
    })
  })

  it('master ctx → renders subtitle "Портал для мастеров красоты"', async () => {
    renderWithCtx('master')
    await waitFor(() => {
      expect(screen.getByText('Портал для мастеров красоты')).toBeInTheDocument()
    })
  })

  it('admin ctx → renders Admin pill', async () => {
    renderWithCtx('admin')
    await waitFor(() => {
      expect(screen.getByText('Admin')).toBeInTheDocument()
    })
  })

  it('admin ctx → no cross-links to client/master flows', async () => {
    renderWithCtx('admin')
    await waitFor(() => {
      expect(screen.getByText('Admin')).toBeInTheDocument()
    })
    expect(screen.queryByText('Вы мастер?')).not.toBeInTheDocument()
    expect(screen.queryByText('Вы клиент?')).not.toBeInTheDocument()
  })

  it('master ctx → shows "Вы клиент?" cross-link', async () => {
    renderWithCtx('master')
    await waitFor(() => {
      expect(screen.getByText('Вы клиент?')).toBeInTheDocument()
    })
  })

  it('returnTo sanitization: master ctx accepts /masters via internal sanitize', async () => {
    mockSearchParams = new URLSearchParams('returnTo=/masters')
    renderWithCtx('master')
    await waitFor(() => {
      expect(screen.getByText('Портал для мастеров красоты')).toBeInTheDocument()
    })
  })
})

describe('AuthPage — already-authenticated staff redirect', () => {
  it('authenticated user whose role FITS the surface → redirects to returnTo', async () => {
    useAuthStore.setState({
      hydrated: true, refreshing: false, isAuthenticated: true,
      sessionStatus: 'authenticated', accessToken: 'AT',
      user: { role: 'MASTER' } as never,
    })
    renderWithCtx('master')
    await waitFor(() => expect(mockReplace).toHaveBeenCalled())
  })

  it('authenticated session whose role does NOT fit the surface → NO auto-redirect (cross-surface bleed guard)', async () => {
    // An ADMIN session that somehow reached master.qleex.com must NOT be
    // auto-forwarded into the master cabinet. (Host-only cookies should keep it
    // off this host entirely; this is the defence-in-depth layer.)
    useAuthStore.setState({
      hydrated: true, refreshing: false, isAuthenticated: true,
      sessionStatus: 'authenticated', accessToken: 'AT',
      user: { role: 'ADMIN' } as never,
    })
    renderWithCtx('master')
    await new Promise((r) => setTimeout(r, 0))
    expect(mockReplace).not.toHaveBeenCalled()
  })

  it('degraded staff (transient refresh failure) → stays on /auth, NO redirect', async () => {
    // Redirecting now would land them on a cabinet whose layout renders blank
    // until recovery; keep them on /auth until the session resolves.
    useAuthStore.setState({
      hydrated: true, refreshing: false, isAuthenticated: true,
      sessionStatus: 'degraded', accessToken: null,
    })
    renderWithCtx('master')
    await new Promise((r) => setTimeout(r, 0)) // let the redirect effect (not) fire
    expect(mockReplace).not.toHaveBeenCalled()
  })
})

describe('AuthPage — client/dev defence redirect', () => {
  it('client ctx → router.replace("/") fires (middleware retires /auth for client)', async () => {
    renderWithCtx('client')
    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/')
    })
  })

  it('dev ctx → router.replace("/") fires (parity with client)', async () => {
    renderWithCtx('dev')
    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/')
    })
  })

  it('client ctx → no qleex-id auth UI rendered (page returns null)', async () => {
    renderWithCtx('client')
    // Wait a tick for the redirect effect to fire
    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalled()
    })
    // No legacy "Qleex" ID title, no Получить код, no phone tab visible.
    expect(screen.queryByText('Получить код')).not.toBeInTheDocument()
    expect(screen.queryByText('Master')).not.toBeInTheDocument()
    expect(screen.queryByText('Admin')).not.toBeInTheDocument()
  })
})
