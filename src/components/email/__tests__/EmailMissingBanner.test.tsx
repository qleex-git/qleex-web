import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { EmailMissingBanner } from '../EmailMissingBanner'

// V67 / PR-1: dismissal moved from device-scoped localStorage to per-account
// `users.ui_state.emailBannerDismissedAt`. Tests now drive state via the
// auth-store mock (which now carries `uiState`) and assert on the
// `/app/me/ui-state` PATCH side-effect instead of a localStorage key.

type MockUser = { id: string; email?: string; uiState?: Record<string, unknown> } | null
const mockAuth = vi.hoisted(() => ({
  isAuthenticated: true,
  user: { id: 'u1', uiState: {} } as MockUser,
  setUser: vi.fn((u: NonNullable<MockUser>) => {
    mockAuth.user = u
  }),
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: Object.assign(
    (selector: (s: typeof mockAuth) => unknown) => selector(mockAuth),
    {
      getState: () => mockAuth,
      setState: (patch: Partial<typeof mockAuth>) => Object.assign(mockAuth, patch),
    },
  ),
}))

vi.mock('@/lib/api/email', () => ({
  emailApi: { requestAdd: vi.fn(), verifyAdd: vi.fn() },
}))

const patchSpy = vi.fn(async (_url: string, body: Record<string, unknown>) => ({
  data: {
    data: { ...mockAuth.user, uiState: { ...mockAuth.user?.uiState, ...body } },
  },
}))

vi.mock('@/lib/api/helpers', () => ({
  api: { patch: (url: string, body: Record<string, unknown>) => patchSpy(url, body) },
}))

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

describe('EmailMissingBanner', () => {
  beforeEach(() => {
    localStorage.clear()
    patchSpy.mockClear()
    mockAuth.isAuthenticated = true
    mockAuth.user = { id: 'u1', uiState: {} }
  })

  it('renders when user is authenticated without email', () => {
    render(<EmailMissingBanner />, { wrapper })
    expect(screen.getByTestId('email-missing-banner')).toBeInTheDocument()
  })

  it('hides when user has verified email', () => {
    mockAuth.user = { id: 'u1', email: 'alice@example.com', uiState: {} }
    render(<EmailMissingBanner />, { wrapper })
    expect(screen.queryByTestId('email-missing-banner')).toBeNull()
  })

  it('hides when unauthenticated', () => {
    mockAuth.isAuthenticated = false
    mockAuth.user = null
    render(<EmailMissingBanner />, { wrapper })
    expect(screen.queryByTestId('email-missing-banner')).toBeNull()
  })

  it('hides when dismissed within 7d (uiState.emailBannerDismissedAt)', () => {
    mockAuth.user = {
      id: 'u1',
      uiState: { emailBannerDismissedAt: new Date().toISOString() },
    }
    render(<EmailMissingBanner />, { wrapper })
    expect(screen.queryByTestId('email-missing-banner')).toBeNull()
  })

  it('re-renders after dismissal TTL expires (>7d)', () => {
    const eightDaysAgo = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString()
    mockAuth.user = { id: 'u1', uiState: { emailBannerDismissedAt: eightDaysAgo } }
    render(<EmailMissingBanner />, { wrapper })
    expect(screen.getByTestId('email-missing-banner')).toBeInTheDocument()
  })

  it('dismiss button PATCHes /app/me/ui-state and hides banner', async () => {
    const user = userEvent.setup()
    render(<EmailMissingBanner />, { wrapper })
    await user.click(screen.getByTestId('email-missing-banner-dismiss'))
    // Optimistic update hides immediately; server PATCH then lands.
    expect(screen.queryByTestId('email-missing-banner')).toBeNull()
    await waitFor(() => {
      expect(patchSpy).toHaveBeenCalledWith(
        '/app/me/ui-state',
        expect.objectContaining({ emailBannerDismissedAt: expect.any(String) }),
      )
    })
  })

  it('account-isolation: new account in same browser sees nudge fresh', () => {
    // Account A dismissed (sets uiState).
    mockAuth.user = {
      id: 'a',
      uiState: { emailBannerDismissedAt: new Date().toISOString() },
    }
    const { unmount } = render(<EmailMissingBanner />, { wrapper })
    expect(screen.queryByTestId('email-missing-banner')).toBeNull()
    unmount()

    // Account B logs in on the same browser — server returns empty uiState
    // for the new account, banner must show.
    mockAuth.user = { id: 'b', uiState: {} }
    render(<EmailMissingBanner />, { wrapper })
    expect(screen.getByTestId('email-missing-banner')).toBeInTheDocument()
  })
})
