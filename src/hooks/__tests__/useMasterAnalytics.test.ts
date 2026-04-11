import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'

vi.mock('@/lib/api', () => ({
  mastersApi: {
    getAnalyticsDashboard: vi.fn(),
    getAnalyticsServices: vi.fn(),
    getAnalyticsPeakTimes: vi.fn(),
  },
}))

import { useMasterDashboard, useMasterServiceBreakdown, useMasterPeakTimes } from '../useMasterAnalytics'
import { mastersApi } from '@/lib/api'

let qc: QueryClient

function wrapper({ children }: { children: React.ReactNode }) {
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => {
  vi.clearAllMocks()
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
})

describe('useMasterDashboard', () => {
  it('fetches dashboard for date range', async () => {
    vi.mocked(mastersApi.getAnalyticsDashboard).mockResolvedValue({ totalBookings: 42 } as never)
    const { result } = renderHook(() => useMasterDashboard('2025-06-01', '2025-06-30'), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(mastersApi.getAnalyticsDashboard).toHaveBeenCalledWith('2025-06-01', '2025-06-30')
  })
})

describe('useMasterServiceBreakdown', () => {
  it('fetches service breakdown', async () => {
    vi.mocked(mastersApi.getAnalyticsServices).mockResolvedValue({ services: [] } as never)
    const { result } = renderHook(() => useMasterServiceBreakdown('2025-06-01', '2025-06-30'), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(mastersApi.getAnalyticsServices).toHaveBeenCalledWith('2025-06-01', '2025-06-30')
  })
})

describe('useMasterPeakTimes', () => {
  it('fetches peak times', async () => {
    vi.mocked(mastersApi.getAnalyticsPeakTimes).mockResolvedValue({ peakHours: [], peakDays: [] } as never)
    const { result } = renderHook(() => useMasterPeakTimes('2025-06-01', '2025-06-30'), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(mastersApi.getAnalyticsPeakTimes).toHaveBeenCalledWith('2025-06-01', '2025-06-30')
  })
})
