import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'

vi.mock('@/lib/api', () => ({
  salonsApi: {
    getServiceBreakdown: vi.fn(),
    getPeakTimes: vi.fn(),
    getClientMix: vi.fn(),
    getOccupancy: vi.fn(),
  },
}))

vi.mock('../useSalonStats', () => ({
  useSalonStats: vi.fn(() => ({ data: null, isLoading: false, isError: false })),
}))

import {
  useSalonServiceBreakdown,
  useSalonPeakTimes,
  useSalonClientMix,
  useSalonOccupancy,
} from '../useSalonAnalytics'
import { salonsApi } from '@/lib/api'

let qc: QueryClient

function wrapper({ children }: { children: React.ReactNode }) {
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => {
  vi.clearAllMocks()
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
})

const mkResp = (data: unknown) => ({ data: { data } } as never)

describe('salon analytics hooks', () => {
  it('useSalonServiceBreakdown unwraps r.data.data', async () => {
    vi.mocked(salonsApi.getServiceBreakdown).mockResolvedValue(mkResp({ services: ['x'] }))
    const { result } = renderHook(() => useSalonServiceBreakdown('2025-06-01', '2025-06-30'), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual({ services: ['x'] })
  })

  it('useSalonPeakTimes', async () => {
    vi.mocked(salonsApi.getPeakTimes).mockResolvedValue(mkResp({ hours: [] }))
    const { result } = renderHook(() => useSalonPeakTimes('2025-06-01', '2025-06-30'), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
  })

  it('useSalonClientMix', async () => {
    vi.mocked(salonsApi.getClientMix).mockResolvedValue(mkResp({ regular: 10, new: 5 }))
    const { result } = renderHook(() => useSalonClientMix('2025-06-01', '2025-06-30'), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
  })

  it('useSalonOccupancy', async () => {
    vi.mocked(salonsApi.getOccupancy).mockResolvedValue(mkResp({ percent: 75 }))
    const { result } = renderHook(() => useSalonOccupancy('2025-06-01', '2025-06-30'), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
  })
})
