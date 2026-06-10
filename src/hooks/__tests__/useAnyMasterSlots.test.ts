import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'

vi.mock('@/lib/api', () => ({
  mastersApi: { getAnyMasterSlots: vi.fn() },
}))

import { useAnyMasterSlots } from '../useAnyMasterSlots'
import { mastersApi } from '@/lib/api'

let qc: QueryClient
function wrapper({ children }: { children: React.ReactNode }) {
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => {
  vi.clearAllMocks()
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
})

describe('useAnyMasterSlots', () => {
  it('disabled when category is null', () => {
    const { result } = renderHook(() => useAnyMasterSlots(null, '2025-06-15'), { wrapper })
    expect(result.current.fetchStatus).toBe('idle')
    expect(mastersApi.getAnyMasterSlots).not.toHaveBeenCalled()
  })

  it('disabled when date is null', () => {
    const { result } = renderHook(() => useAnyMasterSlots('HAIRCUTS', null), { wrapper })
    expect(result.current.fetchStatus).toBe('idle')
  })

  it('fetches with category, date, city', async () => {
    vi.mocked(mastersApi.getAnyMasterSlots).mockResolvedValue({ data: { data: [{ time: '10:00' }] } } as never)
    const { result } = renderHook(() => useAnyMasterSlots('HAIRCUTS', '2025-06-15', 'Москва'), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(mastersApi.getAnyMasterSlots).toHaveBeenCalledWith('HAIRCUTS', '2025-06-15', 'Москва')
  })

  it('works without optional city', async () => {
    vi.mocked(mastersApi.getAnyMasterSlots).mockResolvedValue({ data: { data: [] } } as never)
    renderHook(() => useAnyMasterSlots('HAIRCUTS', '2025-06-15'), { wrapper })
    await waitFor(() => expect(mastersApi.getAnyMasterSlots).toHaveBeenCalledWith('HAIRCUTS', '2025-06-15', undefined))
  })
})
