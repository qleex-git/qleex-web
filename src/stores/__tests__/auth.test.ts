import { describe, it, expect, beforeEach } from 'vitest'
import { useAuthStore } from '../auth'

describe('useAuthStore', () => {
  beforeEach(() => {
    useAuthStore.setState({
      user: null,
      accessToken: null,
      refreshToken: null,
    })
    localStorage.clear()
  })

  it('starts unauthenticated', () => {
    const state = useAuthStore.getState()
    expect(state.accessToken).toBeNull()
    expect(state.refreshToken).toBeNull()
    expect(state.user).toBeNull()
  })

  it('setTokens stores tokens in Zustand state', () => {
    useAuthStore.getState().setTokens('access-123', 'refresh-456')
    const state = useAuthStore.getState()
    expect(state.accessToken).toBe('access-123')
    expect(state.refreshToken).toBe('refresh-456')
    expect(state.isAuthenticated).toBe(true)
  })

  it('setUser updates user', () => {
    const user = {
      id: '1',
      role: 'CLIENT' as const,
      status: 'ACTIVE' as const,
      createdAt: '2024-01-01T00:00:00Z',
      accountContext: 'CLIENT' as const,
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
    })
    useAuthStore.getState().logout()
    const state = useAuthStore.getState()
    expect(state.accessToken).toBeNull()
    expect(state.refreshToken).toBeNull()
    expect(state.user).toBeNull()
    expect(state.isAuthenticated).toBe(false)
  })

  it('authenticated when accessToken exists', () => {
    expect(useAuthStore.getState().accessToken).toBeNull()
    useAuthStore.getState().setTokens('tok', 'ref')
    expect(useAuthStore.getState().accessToken).toBe('tok')
  })
})
