import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'

vi.mock('@/lib/admin-api', () => ({
  supportAnalyticsApi: { getOverview: vi.fn() },
}))

import { useSupportAnalytics } from '../useSupportAnalytics'
import { supportAnalyticsApi } from '@/lib/admin-api'

let qc: QueryClient

function wrapper({ children }: { children: React.ReactNode }) {
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => {
  vi.clearAllMocks()
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
})

describe('useSupportAnalytics', () => {
  it('fetches support analytics for given date range', async () => {
    vi.mocked(supportAnalyticsApi.getOverview).mockResolvedValue({ totalTickets: 10 } as never)
    const { result } = renderHook(() => useSupportAnalytics('2025-06-01', '2025-06-30'), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(supportAnalyticsApi.getOverview).toHaveBeenCalledWith('2025-06-01', '2025-06-30')
  })
})
