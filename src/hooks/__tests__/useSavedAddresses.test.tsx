import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'
import { useSavedAddresses } from '../useSavedAddresses'
import { useAuthStore } from '@/stores/auth'
import { api } from '@/lib/axios'

vi.mock('@/lib/axios', () => ({
  api: { get: vi.fn() },
}))

function createWrapper() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return React.createElement(QueryClientProvider, { client: qc }, children)
  }
}

const mockedApiGet = vi.mocked(api.get)

beforeEach(() => {
  mockedApiGet.mockReset()
  // Reset Zustand store between tests
  useAuthStore.setState({ user: null, accessToken: null, hydrated: false, isAuthenticated: false })
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('useSavedAddresses', () => {
  it('does NOT fetch before persist rehydration completes (Issue 2 regression)', () => {
    // Simulates the post-login race: user navigates to /masters, NearbySection mounts and
    // calls useSavedAddresses, but Zustand-persist middleware hasn't yet rehydrated
    // qleex-auth from localStorage. Pre-fix: query fired without Bearer → 401 burst.
    useAuthStore.setState({ hydrated: false, isAuthenticated: true, user: { name: 'Иван', role: 'CLIENT', status: 'ACTIVE' } as never, accessToken: null })

    renderHook(() => useSavedAddresses(), { wrapper: createWrapper() })

    expect(mockedApiGet).not.toHaveBeenCalled()
  })

  it('does NOT fetch when hydrated but unauthenticated', () => {
    useAuthStore.setState({ hydrated: true, isAuthenticated: false, user: null, accessToken: null })

    renderHook(() => useSavedAddresses(), { wrapper: createWrapper() })

    expect(mockedApiGet).not.toHaveBeenCalled()
  })

  it('fetches once hydrated AND authenticated', async () => {
    mockedApiGet.mockResolvedValue({ data: { data: [] } })
    useAuthStore.setState({
      hydrated: true,
      isAuthenticated: true,
      user: { name: 'Иван', role: 'CLIENT', status: 'ACTIVE' } as never,
      accessToken: 'at-stub',
    })

    const { result } = renderHook(() => useSavedAddresses(), { wrapper: createWrapper() })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(mockedApiGet).toHaveBeenCalledWith('/app/me/addresses')
    expect(mockedApiGet).toHaveBeenCalledTimes(1)
    expect(result.current.data).toEqual([])
  })
})
