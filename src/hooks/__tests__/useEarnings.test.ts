import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'

vi.mock('@/lib/api', () => ({
  mastersApi: {
    getEarnings: vi.fn(),
    getEarningsDaily: vi.fn(),
    exportEarningsCsv: vi.fn(),
  },
}))

import { useEarnings, useEarningsDaily } from '../useEarnings'
import { mastersApi } from '@/lib/api'

const mockGetEarnings = vi.mocked(mastersApi.getEarnings)
const mockGetEarningsDaily = vi.mocked(mastersApi.getEarningsDaily)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => vi.clearAllMocks())

describe('useEarnings', () => {
  it('fetches with correct params', async () => {
    mockGetEarnings.mockResolvedValue({ data: { success: true, data: {
      total: 5000, totalKopecks: 500000, platformFee: 500, platformFeeKopecks: 50000,
      payout: 4500, payoutKopecks: 450000, bookingsCount: 3, avgCheckRubles: 1666,
    } } } as never)

    const { result } = renderHook(() => useEarnings('2026-03-01', '2026-03-31'), { wrapper })

    await waitFor(() => expect(result.current.data).toBeDefined())
    expect(mockGetEarnings).toHaveBeenCalledWith('2026-03-01', '2026-03-31')
    expect(result.current.data?.avgCheckRubles).toBe(1666)
  })
})

describe('useEarningsDaily', () => {
  it('fetches with correct params', async () => {
    mockGetEarningsDaily.mockResolvedValue({ data: { success: true, data: [
      { date: '2026-03-01', totalRubles: 3000, paidBookingsCount: 2 },
    ] } } as never)

    const { result } = renderHook(() => useEarningsDaily('2026-03-01', '2026-03-31'), { wrapper })

    await waitFor(() => expect(result.current.data).toBeDefined())
    expect(mockGetEarningsDaily).toHaveBeenCalledWith('2026-03-01', '2026-03-31')
    expect(result.current.data).toHaveLength(1)
  })
})
