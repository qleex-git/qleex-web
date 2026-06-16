import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'

// Mutable auth state the mocked store returns. The layout reads it via the
// object form `const { ... } = useAuthStore()`, so the mock returns this object
// whenever called with no selector.
let authState: {
  user: { role: string } | null
  accessToken: string | null
  hydrated: boolean
  refreshing: boolean
}

const replace = vi.fn()
let mockSearchParams = new URLSearchParams()

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace }),
  usePathname: () => '/admin',
  useSearchParams: () => mockSearchParams,
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: vi.fn(() => authState),
}))

vi.mock('@/lib/urls', () => ({
  buildLocalAuthUrl: (path: string) => `/auth?returnTo=${path}`,
}))

vi.mock('@/lib/permissions', () => ({
  // Mirror the real canAccessAdmin (ADMIN/FINANCE/SUPER_ADMIN) so the guard
  // coverage doesn't drift from lib/permissions.
  canAccessAdmin: (role: string) => role === 'ADMIN' || role === 'FINANCE' || role === 'SUPER_ADMIN',
}))

vi.mock('@/components/admin/AdminSidebar', () => ({ AdminSidebar: () => <div data-testid="sidebar" /> }))
vi.mock('@/components/admin/AdminBottomNav', () => ({ AdminBottomNav: () => <div data-testid="bottomnav" /> }))
vi.mock('@/components/admin/AccessDenied', () => ({ AccessDenied: () => <div data-testid="access-denied" /> }))

import AdminLayout from '../layout'

beforeEach(() => {
  replace.mockClear()
  mockSearchParams = new URLSearchParams()
  authState = { user: null, accessToken: null, hydrated: false, refreshing: false }
})

describe('AdminLayout auth gate', () => {
  it('does NOT redirect while refreshing', () => {
    authState = { user: { role: 'ADMIN' }, accessToken: null, hydrated: true, refreshing: true }
    render(<AdminLayout><div>child</div></AdminLayout>)
    expect(replace).not.toHaveBeenCalled()
    expect(screen.queryByText('child')).toBeNull()
  })

  it('does NOT redirect when a persisted user awaits silent refresh (F5 reload race)', () => {
    // hydrated, refreshing already settled to false (child effect runs before
    // Providers flips it), AT not yet restored, but a persisted user exists →
    // the silent refresh is about to run. Bouncing here would log a valid admin
    // out on every reload — the bug this guard prevents.
    authState = { user: { role: 'ADMIN' }, accessToken: null, hydrated: true, refreshing: false }
    render(<AdminLayout><div>child</div></AdminLayout>)
    expect(replace).not.toHaveBeenCalled()
    expect(screen.queryByText('child')).toBeNull() // renders null, still waiting
  })

  it('redirects to /auth when genuinely logged out (no user, no AT)', () => {
    authState = { user: null, accessToken: null, hydrated: true, refreshing: false }
    render(<AdminLayout><div>child</div></AdminLayout>)
    expect(replace).toHaveBeenCalledWith('/auth?returnTo=/admin')
  })

  it('preserves the query string in returnTo so re-auth lands on the filtered page', () => {
    mockSearchParams = new URLSearchParams('tab=analytics&status=pending')
    authState = { user: null, accessToken: null, hydrated: true, refreshing: false }
    render(<AdminLayout><div>child</div></AdminLayout>)
    expect(replace).toHaveBeenCalledWith('/auth?returnTo=/admin?tab=analytics&status=pending')
  })

  it('renders chrome for an authenticated admin', () => {
    authState = { user: { role: 'ADMIN' }, accessToken: 'at', hydrated: true, refreshing: false }
    render(<AdminLayout><div>child</div></AdminLayout>)
    expect(replace).not.toHaveBeenCalled()
    expect(screen.getByText('child')).toBeInTheDocument()
    expect(screen.getByTestId('sidebar')).toBeInTheDocument()
  })

  it('shows AccessDenied for an authenticated non-admin', () => {
    authState = { user: { role: 'CLIENT' }, accessToken: 'at', hydrated: true, refreshing: false }
    render(<AdminLayout><div>child</div></AdminLayout>)
    expect(screen.getByTestId('access-denied')).toBeInTheDocument()
    expect(replace).toHaveBeenCalledWith('/')
  })
})
