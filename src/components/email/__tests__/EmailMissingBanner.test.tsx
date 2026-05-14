import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { EmailMissingBanner } from '../EmailMissingBanner'

type MockUser = { id: string; email?: string } | null
const mockAuth = vi.hoisted(() => ({
  isAuthenticated: true,
  user: { id: 'u1' } as MockUser,
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: (selector: (s: typeof mockAuth) => unknown) => selector(mockAuth),
}))

vi.mock('@/lib/api/email', () => ({
  emailApi: { requestAdd: vi.fn(), verifyAdd: vi.fn() },
}))

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

describe('EmailMissingBanner', () => {
  beforeEach(() => {
    localStorage.clear()
    mockAuth.isAuthenticated = true
    mockAuth.user = { id: 'u1' }
  })

  it('renders when user is authenticated without email', () => {
    render(<EmailMissingBanner />, { wrapper })
    expect(screen.getByTestId('email-missing-banner')).toBeInTheDocument()
  })

  it('hides when user has verified email', () => {
    mockAuth.user = { id: 'u1', email: 'alice@example.com' }
    render(<EmailMissingBanner />, { wrapper })
    expect(screen.queryByTestId('email-missing-banner')).toBeNull()
  })

  it('hides when unauthenticated', () => {
    mockAuth.isAuthenticated = false
    mockAuth.user = null
    render(<EmailMissingBanner />, { wrapper })
    expect(screen.queryByTestId('email-missing-banner')).toBeNull()
  })

  it('hides when dismissed within 7d (localStorage)', () => {
    localStorage.setItem('qleex.emailMissingBanner.dismissedAt', String(Date.now()))
    render(<EmailMissingBanner />, { wrapper })
    expect(screen.queryByTestId('email-missing-banner')).toBeNull()
  })

  it('re-renders after dismissal TTL expires', () => {
    const eightDaysAgo = Date.now() - 8 * 24 * 60 * 60 * 1000
    localStorage.setItem('qleex.emailMissingBanner.dismissedAt', String(eightDaysAgo))
    render(<EmailMissingBanner />, { wrapper })
    expect(screen.getByTestId('email-missing-banner')).toBeInTheDocument()
  })

  it('dismiss button writes localStorage + hides banner', async () => {
    const user = userEvent.setup()
    render(<EmailMissingBanner />, { wrapper })
    await user.click(screen.getByTestId('email-missing-banner-dismiss'))
    expect(localStorage.getItem('qleex.emailMissingBanner.dismissedAt')).not.toBeNull()
    expect(screen.queryByTestId('email-missing-banner')).toBeNull()
  })
})
