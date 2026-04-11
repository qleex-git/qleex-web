import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'

vi.mock('@/lib/api', () => ({
  mastersApi: { setVacation: vi.fn() },
}))

import { useSetVacation } from '../useVacation'
import { mastersApi } from '@/lib/api'

let qc: QueryClient
function wrapper({ children }: { children: React.ReactNode }) {
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => {
  vi.clearAllMocks()
  qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
})

describe('useSetVacation', () => {
  it('sets vacation and invalidates relevant queries', async () => {
    vi.mocked(mastersApi.setVacation).mockResolvedValue({ data: { data: { affectedBookingsCount: 0 } } } as never)
    const invalidateSpy = vi.spyOn(qc, 'invalidateQueries')

    const { result } = renderHook(() => useSetVacation(), { wrapper })
    await act(async () => {
      await result.current.mutateAsync({ vacationStart: '2025-06-15', vacationEnd: '2025-06-30' } as never)
    })

    expect(mastersApi.setVacation).toHaveBeenCalled()
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['master', 'me'] })
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['master', 'schedule-exceptions'] })
  })
})
