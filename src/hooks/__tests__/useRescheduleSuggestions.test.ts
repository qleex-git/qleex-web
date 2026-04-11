import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'

vi.mock('@/lib/api', () => ({
  bookingsApi: { getRescheduleSuggestions: vi.fn() },
}))

import { useRescheduleSuggestions } from '../useRescheduleSuggestions'
import { bookingsApi } from '@/lib/api'

let qc: QueryClient
function wrapper({ children }: { children: React.ReactNode }) {
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => {
  vi.clearAllMocks()
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
})

const mkResp = (data: unknown) => ({ data: { data } } as never)

describe('useRescheduleSuggestions', () => {
  it('disabled when bookingId is null', () => {
    const { result } = renderHook(() => useRescheduleSuggestions(null), { wrapper })
    expect(result.current.fetchStatus).toBe('idle')
    expect(bookingsApi.getRescheduleSuggestions).not.toHaveBeenCalled()
  })

  it('fetches suggestions for given bookingId', async () => {
    vi.mocked(bookingsApi.getRescheduleSuggestions).mockResolvedValue(mkResp([{ time: '10:00' }]))
    const { result } = renderHook(() => useRescheduleSuggestions('b1'), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(bookingsApi.getRescheduleSuggestions).toHaveBeenCalledWith('b1')
  })

  it('returns empty array when data null', async () => {
    vi.mocked(bookingsApi.getRescheduleSuggestions).mockResolvedValue(mkResp(null))
    const { result } = renderHook(() => useRescheduleSuggestions('b1'), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual([])
  })
})
