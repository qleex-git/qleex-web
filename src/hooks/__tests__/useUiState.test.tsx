import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  useUiState,
  useUpdateUiState,
  isDismissedRecently,
  SEVEN_DAYS_MS,
  THIRTY_DAYS_MS,
} from '../useUiState'

type MockUser = { id: string; uiState?: Record<string, unknown> } | null
const mockAuth = vi.hoisted(() => ({
  user: { id: 'u1', uiState: {} as Record<string, unknown> } as MockUser,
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

beforeEach(() => {
  mockAuth.user = { id: 'u1', uiState: {} }
  mockAuth.setUser.mockClear()
  patchSpy.mockClear()
})

describe('isDismissedRecently', () => {
  it('returns false for null/undefined', () => {
    expect(isDismissedRecently(null)).toBe(false)
    expect(isDismissedRecently(undefined)).toBe(false)
  })

  it('returns false for malformed timestamp', () => {
    expect(isDismissedRecently('yesterday')).toBe(false)
  })

  it('returns true within default 7-day window', () => {
    const now = Date.parse('2026-05-25T12:00:00Z')
    const sixDaysAgo = new Date(now - 6 * 24 * 60 * 60 * 1000).toISOString()
    expect(isDismissedRecently(sixDaysAgo, SEVEN_DAYS_MS, now)).toBe(true)
  })

  it('returns false past 7-day window', () => {
    const now = Date.parse('2026-05-25T12:00:00Z')
    const eightDaysAgo = new Date(now - 8 * 24 * 60 * 60 * 1000).toISOString()
    expect(isDismissedRecently(eightDaysAgo, SEVEN_DAYS_MS, now)).toBe(false)
  })

  it('honours custom TTL', () => {
    const now = Date.parse('2026-05-25T12:00:00Z')
    const tenDaysAgo = new Date(now - 10 * 24 * 60 * 60 * 1000).toISOString()
    expect(isDismissedRecently(tenDaysAgo, THIRTY_DAYS_MS, now)).toBe(true)
    expect(isDismissedRecently(tenDaysAgo, SEVEN_DAYS_MS, now)).toBe(false)
  })
})

describe('useUiState', () => {
  it('reads uiState from auth store', () => {
    mockAuth.user = {
      id: 'u1',
      uiState: {
        emailBannerDismissedAt: '2026-05-25T12:00:00Z',
        preferredRouteMode: 'walk',
      },
    }
    const { result } = renderHook(() => useUiState(), { wrapper })
    expect(result.current.emailBannerDismissedAt).toBe('2026-05-25T12:00:00Z')
    expect(result.current.preferredRouteMode).toBe('walk')
  })

  it('returns empty for missing user', () => {
    mockAuth.user = null
    const { result } = renderHook(() => useUiState(), { wrapper })
    expect(result.current).toEqual({})
  })

  it('passes unknown keys through (forward-compat)', () => {
    mockAuth.user = {
      id: 'u1',
      uiState: { newFutureKey: 'value', emailBannerDismissedAt: null },
    }
    const { result } = renderHook(() => useUiState(), { wrapper })
    expect(result.current).toHaveProperty('newFutureKey', 'value')
  })

  it('returns empty when uiState is malformed (graceful)', () => {
    mockAuth.user = {
      id: 'u1',
      // wrong type for preferredRouteMode — Zod safeParse should fail and we
      // return empty rather than throw.
      uiState: { preferredRouteMode: 42 } as Record<string, unknown>,
    }
    const { result } = renderHook(() => useUiState(), { wrapper })
    expect(result.current).toEqual({})
  })
})

describe('useUpdateUiState', () => {
  it('PATCHes /app/me/ui-state with the patch body', async () => {
    const { result } = renderHook(() => useUpdateUiState(), { wrapper })
    await act(async () => {
      await result.current.mutateAsync({
        emailBannerDismissedAt: '2026-05-25T12:00:00Z',
      })
    })
    expect(patchSpy).toHaveBeenCalledWith('/app/me/ui-state', {
      emailBannerDismissedAt: '2026-05-25T12:00:00Z',
    })
  })

  it('optimistically updates user.uiState on mutate', async () => {
    const { result } = renderHook(() => useUpdateUiState(), { wrapper })
    await act(async () => {
      await result.current.mutateAsync({ preferredRouteMode: 'walk' })
    })
    // setUser was called: at least once with the optimistic value, and once
    // with the server response.
    expect(mockAuth.setUser).toHaveBeenCalled()
    const calls = mockAuth.setUser.mock.calls
    const lastCall = calls[calls.length - 1]!
    expect(lastCall[0].uiState).toMatchObject({ preferredRouteMode: 'walk' })
  })

  it('rolls back to previous user on error', async () => {
    const prevUser = { id: 'u1', uiState: { preferredRouteMode: 'car' } }
    mockAuth.user = prevUser
    patchSpy.mockRejectedValueOnce(new Error('500 boom'))
    const { result } = renderHook(() => useUpdateUiState(), { wrapper })

    await act(async () => {
      try {
        await result.current.mutateAsync({ preferredRouteMode: 'walk' })
      } catch {
        /* expected */
      }
    })

    await waitFor(() => {
      // Last setUser call is the rollback to prevUser.
      const calls = mockAuth.setUser.mock.calls
      const lastCall = calls[calls.length - 1]!
      expect(lastCall[0]).toEqual(prevUser)
    })
  })
})
