import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'

vi.mock('@/lib/api', () => ({
  favoritesApi: {
    list: vi.fn(),
    ids: vi.fn(),
    add: vi.fn(),
    remove: vi.fn(),
  },
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: vi.fn((selector: (s: { isAuthenticated: boolean }) => unknown) =>
    selector({ isAuthenticated: true })
  ),
}))

vi.mock('@/lib/analytics', () => ({
  track: vi.fn(),
}))

vi.mock('@/lib/haptics', () => ({
  hapticTap: vi.fn(),
}))

vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn() }),
}))

import { useFavoriteIds, useFavoritesList, useToggleFavorite } from '../useFavorites'
import { favoritesApi } from '@/lib/api'
import { track } from '@/lib/analytics'

const mockIds = vi.mocked(favoritesApi.ids)
const mockList = vi.mocked(favoritesApi.list)
const mockAdd = vi.mocked(favoritesApi.add)
const mockRemove = vi.mocked(favoritesApi.remove)
const mockTrack = vi.mocked(track)

let queryClient: QueryClient

function wrapper({ children }: { children: React.ReactNode }) {
  return React.createElement(QueryClientProvider, { client: queryClient }, children)
}

beforeEach(() => {
  vi.clearAllMocks()
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
})

describe('useFavoriteIds', () => {
  it('fetches and returns a Set of IDs', async () => {
    mockIds.mockResolvedValue({
      data: { success: true, data: ['id1', 'id2'] },
    } as never)

    const { result } = renderHook(() => useFavoriteIds(), { wrapper })

    await waitFor(() => expect(result.current.data).toBeDefined())
    expect(result.current.data).toBeInstanceOf(Set)
    expect(result.current.data!.has('id1')).toBe(true)
    expect(result.current.data!.has('id2')).toBe(true)
  })
})

describe('useFavoritesList', () => {
  it('fetches favorites list', async () => {
    mockList.mockResolvedValue({
      data: { success: true, data: [{ id: 'm1', displayName: 'Master' }] },
    } as never)

    const { result } = renderHook(() => useFavoritesList(), { wrapper })

    await waitFor(() => expect(result.current.data).toHaveLength(1))
    expect(result.current.data![0]!.displayName).toBe('Master')
  })
})

describe('useToggleFavorite', () => {
  it('adds favorite optimistically', async () => {
    queryClient.setQueryData(['favorite-ids'], new Set<string>())
    mockAdd.mockResolvedValue({ data: { success: true } } as never)

    const { result } = renderHook(() => useToggleFavorite(), { wrapper })

    await act(async () => {
      result.current.mutate({ masterId: 'm1', isFavorite: false, source: 'card' })
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(mockAdd).toHaveBeenCalledWith('m1')
    expect(mockTrack).toHaveBeenCalledWith('favorite_added', { masterId: 'm1', source: 'card' })
  })

  it('removes favorite optimistically', async () => {
    queryClient.setQueryData(['favorite-ids'], new Set(['m1']))
    mockRemove.mockResolvedValue({ data: { success: true } } as never)

    const { result } = renderHook(() => useToggleFavorite(), { wrapper })

    await act(async () => {
      result.current.mutate({ masterId: 'm1', isFavorite: true, source: 'profile' })
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(mockRemove).toHaveBeenCalledWith('m1')
    expect(mockTrack).toHaveBeenCalledWith('favorite_removed', { masterId: 'm1', source: 'profile' })
  })
})
