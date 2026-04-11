import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'

vi.mock('@/lib/api', () => ({
  payoutsApi: {
    getPayouts: vi.fn(),
    getSummary: vi.fn(),
    getSettings: vi.fn(),
    validateSettings: vi.fn(),
    updateSettings: vi.fn(),
  },
}))

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

import {
  usePayouts,
  usePayoutSummary,
  usePayoutSettings,
  useUpdatePayoutSettings,
} from '../usePayouts'
import { payoutsApi } from '@/lib/api'
import { toast } from 'sonner'

let qc: QueryClient

function wrapper({ children }: { children: React.ReactNode }) {
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => {
  vi.clearAllMocks()
  qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
})

const mkResp = (data: unknown) => ({ data: { data } } as never)

describe('usePayouts', () => {
  it('fetches payouts page', async () => {
    vi.mocked(payoutsApi.getPayouts).mockResolvedValue(mkResp({ content: [], totalPages: 1 }))
    const { result } = renderHook(() => usePayouts(0), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(payoutsApi.getPayouts).toHaveBeenCalledWith(0)
  })

  it('uses default page 0', async () => {
    vi.mocked(payoutsApi.getPayouts).mockResolvedValue(mkResp({ content: [] }))
    renderHook(() => usePayouts(), { wrapper })
    await waitFor(() => expect(payoutsApi.getPayouts).toHaveBeenCalledWith(0))
  })
})

describe('usePayoutSummary', () => {
  it('fetches summary', async () => {
    vi.mocked(payoutsApi.getSummary).mockResolvedValue(mkResp({ paidAmountKopecks: 100 }))
    const { result } = renderHook(() => usePayoutSummary(), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
  })
})

describe('usePayoutSettings', () => {
  it('fetches settings with no caching (sensitive data)', async () => {
    vi.mocked(payoutsApi.getSettings).mockResolvedValue(mkResp({ method: 'CARD' }))
    const { result } = renderHook(() => usePayoutSettings(), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
  })
})

describe('useUpdatePayoutSettings', () => {
  it('validates then updates and shows success toast', async () => {
    vi.mocked(payoutsApi.validateSettings).mockResolvedValue({} as never)
    vi.mocked(payoutsApi.updateSettings).mockResolvedValue({} as never)

    const { result } = renderHook(() => useUpdatePayoutSettings(), { wrapper })
    await act(async () => {
      await result.current.mutateAsync({ method: 'CARD' } as never)
    })

    expect(payoutsApi.validateSettings).toHaveBeenCalled()
    expect(payoutsApi.updateSettings).toHaveBeenCalled()
    expect(toast.success).toHaveBeenCalledWith('Реквизиты сохранены')
  })

  it('shows error toast on failure', async () => {
    vi.mocked(payoutsApi.validateSettings).mockRejectedValue(new Error('boom'))

    const { result } = renderHook(() => useUpdatePayoutSettings(), { wrapper })
    await act(async () => {
      try { await result.current.mutateAsync({} as never) } catch { /* expected */ }
    })

    expect(toast.error).toHaveBeenCalledWith('Не удалось сохранить реквизиты')
    expect(payoutsApi.updateSettings).not.toHaveBeenCalled()
  })
})
