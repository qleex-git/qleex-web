import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'

vi.mock('@/lib/api', () => ({
  favoritesApi: {
    list: vi.fn(),
    listEnriched: vi.fn(),
    ids: vi.fn(),
    add: vi.fn(),
    addBulk: vi.fn(),
    remove: vi.fn(),
  },
}))

let mockIsAuthenticated = false
vi.mock('@/stores/auth', () => ({
  useAuthStore: vi.fn((selector: (s: { isAuthenticated: boolean }) => unknown) =>
    selector({ isAuthenticated: mockIsAuthenticated }),
  ),
}))

vi.mock('@/lib/analytics', () => ({ track: vi.fn() }))
vi.mock('@/lib/haptics', () => ({ hapticTap: vi.fn() }))
vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}))

import { useFavoriteIds, useToggleFavorite, resetGuestMergeLatch } from '../useFavorites'
import { favoritesApi } from '@/lib/api'
import { track } from '@/lib/analytics'
import { toast } from 'sonner'
import {
  GUEST_FAVORITES_MAX,
  addGuestFavorite,
  clearGuestFavorites,
  readGuestFavorites,
  type BulkFavoritesOutcome,
} from '@/lib/guest-favorites'

const mockIds = vi.mocked(favoritesApi.ids)
const mockAdd = vi.mocked(favoritesApi.add)
const mockAddBulk = vi.mocked(favoritesApi.addBulk)
const mockRemove = vi.mocked(favoritesApi.remove)
const mockTrack = vi.mocked(track)

let queryClient: QueryClient

function wrapper({ children }: { children: React.ReactNode }) {
  return React.createElement(QueryClientProvider, { client: queryClient }, children)
}

beforeEach(() => {
  vi.clearAllMocks()
  window.localStorage.clear()
  clearGuestFavorites()
  resetGuestMergeLatch()
  mockIsAuthenticated = false
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
})

describe('useFavoriteIds — anonymous visitor', () => {
  it('serves the guest set from localStorage instead of an empty/disabled query', async () => {
    addGuestFavorite('m1')
    const { result } = renderHook(() => useFavoriteIds(), { wrapper })

    await waitFor(() => expect(result.current.data?.has('m1')).toBe(true))
    expect(mockIds).not.toHaveBeenCalled()
  })

  it('never returns undefined for a guest — there is no loading state to wait on', () => {
    const { result } = renderHook(() => useFavoriteIds(), { wrapper })
    expect(result.current.data).toBeInstanceOf(Set)
    expect(result.current.isLoading).toBe(false)
  })

  it('reflects a write made by another tab', async () => {
    const { result } = renderHook(() => useFavoriteIds(), { wrapper })
    expect(result.current.data?.size).toBe(0)

    act(() => {
      // Another tab wrote the key; this tab only gets the `storage` event.
      window.localStorage.setItem(
        'qleex-guest-favorites',
        JSON.stringify({ v: 1, items: [{ id: 'from-other-tab', at: Date.now() }] }),
      )
      window.dispatchEvent(new StorageEvent('storage', { key: 'qleex-guest-favorites' }))
    })

    await waitFor(() => expect(result.current.data?.has('from-other-tab')).toBe(true))
  })
})

describe('useToggleFavorite — anonymous visitor', () => {
  it('saves to localStorage and never hits the API', async () => {
    const { result } = renderHook(() => useToggleFavorite(), { wrapper })

    act(() => result.current.mutate({ masterId: 'm1', isFavorite: false, source: 'card' }))

    await waitFor(() => expect(readGuestFavorites()).toEqual(['m1']))
    expect(mockAdd).not.toHaveBeenCalled()
  })

  it('un-favouriting removes it from localStorage and never hits the API', async () => {
    addGuestFavorite('m1')
    const { result } = renderHook(() => useToggleFavorite(), { wrapper })

    act(() => result.current.mutate({ masterId: 'm1', isFavorite: true, source: 'card' }))

    await waitFor(() => expect(readGuestFavorites()).toEqual([]))
    expect(mockRemove).not.toHaveBeenCalled()
  })

  it('still emits the analytics events (consent gating lives inside track())', async () => {
    const { result } = renderHook(() => useToggleFavorite(), { wrapper })
    act(() => result.current.mutate({ masterId: 'm1', isFavorite: false, source: 'card' }))
    await waitFor(() =>
      expect(mockTrack).toHaveBeenCalledWith(
        'favorite_added',
        expect.objectContaining({ masterId: 'm1', source: 'card', guest: true }),
      ),
    )
  })

  it('tells the visitor when the local cap is reached instead of failing silently', async () => {
    for (let i = 0; i < GUEST_FAVORITES_MAX; i++) addGuestFavorite(`m${i}`)
    const { result } = renderHook(() => useToggleFavorite(), { wrapper })

    act(() => result.current.mutate({ masterId: 'overflow', isFavorite: false, source: 'card' }))

    await waitFor(() => expect(toast.error).toHaveBeenCalled())
    expect(readGuestFavorites()).toHaveLength(GUEST_FAVORITES_MAX)
  })

  it('reports guestCapReached so the caller can suppress a false "added" toast', () => {
    for (let i = 0; i < GUEST_FAVORITES_MAX; i++) addGuestFavorite(`m${i}`)
    const { result } = renderHook(() => useToggleFavorite(), { wrapper })
    expect(result.current.guestCapReached).toBe(true)
  })

  it('guestCapReached is false below the cap', () => {
    addGuestFavorite('m1')
    const { result } = renderHook(() => useToggleFavorite(), { wrapper })
    expect(result.current.guestCapReached).toBe(false)
  })

  it('guestCapReached is never true for a signed-in user (the server owns that cap)', () => {
    for (let i = 0; i < GUEST_FAVORITES_MAX; i++) addGuestFavorite(`m${i}`)
    mockIsAuthenticated = true
    mockIds.mockResolvedValue({ data: { success: true, data: [] } } as never)
    const { result } = renderHook(() => useToggleFavorite(), { wrapper })
    expect(result.current.guestCapReached).toBe(false)
  })
})

describe('guest → account merge on login', () => {
  function loggedInWith(serverIds: string[]) {
    mockIsAuthenticated = true
    mockIds.mockResolvedValue({ data: { success: true, data: serverIds } } as never)
  }

  function bulkReplies(outcome: Partial<BulkFavoritesOutcome>) {
    mockAddBulk.mockImplementation((ids: string[]) =>
      Promise.resolve({
        data: {
          success: true,
          data: { added: ids, skipped: [], rejected: [], ...outcome },
        },
      }) as never,
    )
  }

  it('merges with ONE bulk call, not one POST per master', async () => {
    addGuestFavorite('a')
    addGuestFavorite('b')
    addGuestFavorite('c')
    bulkReplies({})
    loggedInWith([])

    renderHook(() => useFavoriteIds(), { wrapper })

    await waitFor(() => expect(mockAddBulk).toHaveBeenCalledWith(['a', 'b', 'c']))
    expect(mockAddBulk).toHaveBeenCalledTimes(1)
    expect(mockAdd).not.toHaveBeenCalled()
    await waitFor(() => expect(readGuestFavorites()).toEqual([]))
  })

  it('does NOT toggle off a master the account already had favourited', async () => {
    addGuestFavorite('already')
    bulkReplies({})
    loggedInWith(['already'])

    renderHook(() => useFavoriteIds(), { wrapper })

    await waitFor(() => expect(readGuestFavorites()).toEqual([]))
    expect(mockAddBulk).not.toHaveBeenCalled()
    expect(mockAdd).not.toHaveBeenCalled()
    expect(mockRemove).not.toHaveBeenCalled()
  })

  it('waits for the real server list — it never merges against an unloaded set', async () => {
    addGuestFavorite('already')
    bulkReplies({})
    mockIsAuthenticated = true
    let resolveIds: (v: unknown) => void = () => {}
    mockIds.mockReturnValue(
      new Promise((res) => {
        resolveIds = res
      }) as never,
    )

    renderHook(() => useFavoriteIds(), { wrapper })

    // Server list still in flight — nothing may be sent yet, or we would
    // re-add (and, in the naive version, toggle) a master already on the account.
    await new Promise((r) => setTimeout(r, 20))
    expect(mockAddBulk).not.toHaveBeenCalled()

    await act(async () => {
      resolveIds({ data: { success: true, data: ['already'] } })
    })

    await waitFor(() => expect(readGuestFavorites()).toEqual([]))
    expect(mockAddBulk).not.toHaveBeenCalled()
  })

  it('runs at most once even when many hearts are mounted at the same time', async () => {
    addGuestFavorite('g1')
    bulkReplies({})
    loggedInWith([])

    renderHook(
      () => {
        useFavoriteIds()
        useFavoriteIds()
        useFavoriteIds()
      },
      { wrapper },
    )

    await waitFor(() => expect(mockAddBulk).toHaveBeenCalled())
    await new Promise((r) => setTimeout(r, 20))
    expect(mockAddBulk).toHaveBeenCalledTimes(1)
  })

  it('keeps a transiently-rejected pick locally for the next attempt', async () => {
    addGuestFavorite('ok')
    addGuestFavorite('nospace')
    bulkReplies({
      added: ['ok'],
      rejected: [{ masterId: 'nospace', reason: 'LIMIT_REACHED' }],
    })
    loggedInWith([])

    renderHook(() => useFavoriteIds(), { wrapper })

    await waitFor(() => expect(readGuestFavorites()).toEqual(['nospace']))
  })

  it('drops a terminally-rejected pick instead of retrying it forever', async () => {
    addGuestFavorite('ok')
    addGuestFavorite('ghost')
    bulkReplies({
      added: ['ok'],
      rejected: [{ masterId: 'ghost', reason: 'NOT_FOUND' }],
    })
    loggedInWith([])

    renderHook(() => useFavoriteIds(), { wrapper })

    await waitFor(() => expect(readGuestFavorites()).toEqual([]))
  })

  it('keeps every pick when the bulk call itself fails', async () => {
    addGuestFavorite('a')
    addGuestFavorite('b')
    mockAddBulk.mockRejectedValue(new Error('500'))
    loggedInWith([])

    renderHook(() => useFavoriteIds(), { wrapper })

    await waitFor(() => expect(mockAddBulk).toHaveBeenCalled())
    await new Promise((r) => setTimeout(r, 20))
    expect(readGuestFavorites()).toEqual(['a', 'b'])
  })

  it('exposes the merged ids through useFavoriteIds once the merge lands', async () => {
    addGuestFavorite('guestOnly')
    bulkReplies({})
    mockIsAuthenticated = true
    mockIds
      .mockResolvedValueOnce({ data: { success: true, data: [] } } as never)
      .mockResolvedValue({ data: { success: true, data: ['guestOnly'] } } as never)

    const { result } = renderHook(() => useFavoriteIds(), { wrapper })

    await waitFor(() => expect(result.current.data?.has('guestOnly')).toBe(true))
  })

  it('does not merge while anonymous', async () => {
    addGuestFavorite('g1')
    renderHook(() => useFavoriteIds(), { wrapper })
    await new Promise((r) => setTimeout(r, 20))
    expect(mockAddBulk).not.toHaveBeenCalled()
    expect(readGuestFavorites()).toEqual(['g1'])
  })
})
