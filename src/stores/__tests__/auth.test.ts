import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/lib/auth-session', () => ({
  destroySession: vi.fn(() => Promise.resolve()),
}))

import { useAuthStore } from '../auth'

describe('useAuthStore', () => {
  beforeEach(() => {
    useAuthStore.setState({
      user: null,
      accessToken: null,
    })
    localStorage.clear()
  })

  it('logout() clears the RT cookie via destroySession by default', async () => {
    const { destroySession } = await import('@/lib/auth-session')
    vi.mocked(destroySession).mockClear()
    useAuthStore.getState().logout()
    expect(destroySession).toHaveBeenCalledOnce()
    expect(useAuthStore.getState().isAuthenticated).toBe(false)
  })

  it('logout({ keepCookie: true }) clears local state but NEVER touches the cookie', async () => {
    // `surface_mismatch`: the RT is still valid on another surface. destroySession()
    // expires every historical qleex_rt scope incl. the legacy `.qleex.com`-shared
    // one, so calling it here would sign the user out everywhere — the 2026-07 bug.
    const { destroySession } = await import('@/lib/auth-session')
    vi.mocked(destroySession).mockClear()
    useAuthStore.setState({ user: { id: 'u1' } as never, accessToken: 'AT', isAuthenticated: true })
    useAuthStore.getState().logout({ keepCookie: true })
    expect(destroySession).not.toHaveBeenCalled()
    const state = useAuthStore.getState()
    expect(state.isAuthenticated).toBe(false)
    expect(state.accessToken).toBeNull()
    expect(state.user).toBeNull()
  })

  it('starts unauthenticated', () => {
    const state = useAuthStore.getState()
    expect(state.accessToken).toBeNull()
    expect(state.user).toBeNull()
  })

  it('setTokens stores access token in memory (refresh token ignored)', () => {
    useAuthStore.getState().setTokens('access-123', 'refresh-456')
    const state = useAuthStore.getState()
    expect(state.accessToken).toBe('access-123')
    // F127: refreshToken is no longer part of AuthState — RT lives in HttpOnly
    // cookie via /api/auth/session, never reachable from JS. The second arg
    // to setTokens is intentionally unused at this layer.
    expect(state.isAuthenticated).toBe(true)
  })

  it('setAccessToken stores only access token', () => {
    useAuthStore.getState().setAccessToken('at-new')
    const state = useAuthStore.getState()
    expect(state.accessToken).toBe('at-new')
    expect(state.isAuthenticated).toBe(true)
  })

  it('setUser updates user', () => {
    const user = {
      id: '1',
      role: 'CLIENT' as const,
      status: 'ACTIVE' as const,
      createdAt: '2024-01-01T00:00:00Z',
      accountContext: 'CLIENT' as const,
      gender: 'NOT_SPECIFIED' as const,
      uiState: {},
    }
    useAuthStore.getState().setUser(user)
    expect(useAuthStore.getState().user).toEqual(user)
  })

  it('logout clears everything', () => {
    useAuthStore.getState().setTokens('a', 'b')
    useAuthStore.getState().setUser({
      id: '1',
      role: 'CLIENT',
      status: 'ACTIVE',
      createdAt: '2024-01-01T00:00:00Z',
      accountContext: 'CLIENT',
      gender: 'NOT_SPECIFIED',
      uiState: {},
    })
    useAuthStore.getState().logout()
    const state = useAuthStore.getState()
    expect(state.accessToken).toBeNull()
    expect(state.user).toBeNull()
    expect(state.isAuthenticated).toBe(false)
  })

  it('authenticated when accessToken exists', () => {
    expect(useAuthStore.getState().accessToken).toBeNull()
    useAuthStore.getState().setTokens('tok', 'ref')
    expect(useAuthStore.getState().accessToken).toBe('tok')
  })

  // --- sessionStatus lifecycle ---

  it('setTokens / setAccessToken move sessionStatus to authenticated', () => {
    useAuthStore.setState({ sessionStatus: 'bootstrapping' })
    useAuthStore.getState().setTokens('a', 'b')
    expect(useAuthStore.getState().sessionStatus).toBe('authenticated')

    useAuthStore.setState({ sessionStatus: 'bootstrapping' })
    useAuthStore.getState().setAccessToken('at')
    expect(useAuthStore.getState().sessionStatus).toBe('authenticated')
  })

  it('logout moves sessionStatus to anonymous', () => {
    useAuthStore.getState().setAccessToken('at')
    expect(useAuthStore.getState().sessionStatus).toBe('authenticated')
    useAuthStore.getState().logout()
    expect(useAuthStore.getState().sessionStatus).toBe('anonymous')
  })
})
