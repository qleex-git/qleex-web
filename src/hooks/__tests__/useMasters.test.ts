import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'

vi.mock('@/lib/api', () => ({
  mastersApi: {
    list: vi.fn(),
    getById: vi.fn(),
    getSlots: vi.fn(),
    getNextSlot: vi.fn(),
  },
}))

import { useMastersList, useMaster, useMasterSlots, useNextSlot } from '../useMasters'
import { mastersApi } from '@/lib/api'

const mockList = vi.mocked(mastersApi.list)
const mockGetById = vi.mocked(mastersApi.getById)
const mockGetSlots = vi.mocked(mastersApi.getSlots)
const mockGetNextSlot = vi.mocked(mastersApi.getNextSlot)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('useMastersList', () => {
  it('fetches masters list', async () => {
    mockList.mockResolvedValue({
      data: { success: true, data: [{ id: '1', displayName: 'Alice' }] },
    } as never)

    const { result } = renderHook(() => useMastersList({ city: 'ekb' }), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual([{ id: '1', displayName: 'Alice' }])
    expect(mockList).toHaveBeenCalledWith({ city: 'ekb' })
  })

  it('uses correct queryKey with city', async () => {
    mockList.mockResolvedValue({ data: { success: true, data: [] } } as never)
    const { result } = renderHook(() => useMastersList({ city: 'moscow' }), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(mockList).toHaveBeenCalledWith({ city: 'moscow' })
  })

  it('passes q and sort params to API', async () => {
    mockList.mockResolvedValue({ data: { success: true, data: [] } } as never)
    const { result } = renderHook(() => useMastersList({ city: 'ekb', q: 'маник', sort: 'RATING' }), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(mockList).toHaveBeenCalledWith({ city: 'ekb', q: 'маник', sort: 'RATING' })
  })

  it('returns empty array when data is null', async () => {
    mockList.mockResolvedValue({ data: { success: true, data: null } } as never)
    const { result } = renderHook(() => useMastersList({}), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual([])
  })

  it('passes category and price filters to API', async () => {
    mockList.mockResolvedValue({ data: { success: true, data: [] } } as never)
    const { result } = renderHook(() => useMastersList({
      city: 'ekb', category: 'HAIRCUTS', priceMin: 1000, priceMax: 3000,
    }), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(mockList).toHaveBeenCalledWith({
      city: 'ekb', category: 'HAIRCUTS', priceMin: 1000, priceMax: 3000,
    })
  })

  it('passes minRating and availableToday to API', async () => {
    mockList.mockResolvedValue({ data: { success: true, data: [] } } as never)
    const { result } = renderHook(() => useMastersList({
      city: 'ekb', minRating: 4.0, availableToday: true,
    }), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(mockList).toHaveBeenCalledWith({
      city: 'ekb', minRating: 4.0, availableToday: true,
    })
  })
})

describe('useMaster', () => {
  it('fetches master by id', async () => {
    mockGetById.mockResolvedValue({
      data: { success: true, data: { id: 'm1', displayName: 'Bob' } },
    } as never)

    const { result } = renderHook(() => useMaster('m1'), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual({ id: 'm1', displayName: 'Bob' })
  })

  it('is disabled when id is empty', () => {
    const { result } = renderHook(() => useMaster(''), { wrapper })
    expect(result.current.fetchStatus).toBe('idle')
  })
})

describe('useMasterSlots', () => {
  it('fetches slots with all params', async () => {
    mockGetSlots.mockResolvedValue({
      data: { success: true, data: [{ startsAt: '2099-01-15T10:00:00Z', endsAt: '2099-01-15T11:00:00Z' }] },
    } as never)

    const { result } = renderHook(() => useMasterSlots('m1', '2099-01-15', 's1'), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toHaveLength(1)
    expect(mockGetSlots).toHaveBeenCalledWith('m1', '2099-01-15', 's1', undefined, [])
  })

  it('is disabled when params are missing', () => {
    const { result } = renderHook(() => useMasterSlots('m1', '', 's1'), { wrapper })
    expect(result.current.fetchStatus).toBe('idle')
  })
})

describe('useNextSlot', () => {
  it('returns data when masterId + serviceId provided', async () => {
    mockGetNextSlot.mockResolvedValue({
      data: { success: true, data: { startsAt: '2099-01-15T10:00:00Z', endsAt: '2099-01-15T11:00:00Z' } },
    } as never)

    const { result } = renderHook(() => useNextSlot('m1', 's1'), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual({ startsAt: '2099-01-15T10:00:00Z', endsAt: '2099-01-15T11:00:00Z' })
    expect(mockGetNextSlot).toHaveBeenCalledWith('m1', 's1')
  })

  it('is disabled without masterId', () => {
    const { result } = renderHook(() => useNextSlot('', 's1'), { wrapper })
    expect(result.current.fetchStatus).toBe('idle')
  })

  it('is disabled without serviceId (next slot needs a duration)', () => {
    const { result } = renderHook(() => useNextSlot('m1'), { wrapper })
    expect(result.current.fetchStatus).toBe('idle')
  })
})
