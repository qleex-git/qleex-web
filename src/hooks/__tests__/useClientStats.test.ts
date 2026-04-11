import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'

vi.mock('@/lib/api', () => ({
  authApi: { getMyStats: vi.fn() },
}))

import { useClientStats } from '../useClientStats'
import { authApi } from '@/lib/api'

let qc: QueryClient
function wrapper({ children }: { children: React.ReactNode }) {
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => {
  vi.clearAllMocks()
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
})

describe('useClientStats', () => {
  it('fetches client stats from authApi', async () => {
    vi.mocked(authApi.getMyStats).mockResolvedValue({ totalSpentRubles: 5000 } as never)
    const { result } = renderHook(() => useClientStats(), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(authApi.getMyStats).toHaveBeenCalled()
  })
})
