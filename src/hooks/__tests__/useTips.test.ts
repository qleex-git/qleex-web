import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

vi.mock('@/lib/api', () => ({
  bookingsApi: {
    tip: vi.fn(),
  },
}))

import { useTipMaster } from '../useTips'
import { bookingsApi } from '@/lib/api'
import { toast } from 'sonner'

const mockTip = vi.mocked(bookingsApi.tip)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => vi.clearAllMocks())

describe('useTipMaster', () => {
  it('calls bookingsApi.tip with correct params', async () => {
    mockTip.mockResolvedValue({ data: { success: true, data: { paymentId: 'p1', confirmationUrl: null, status: 'PENDING', amountRubles: 300 } } } as never)

    const { result } = renderHook(() => useTipMaster(), { wrapper })

    await act(async () => {
      result.current.mutate({ bookingId: 'b1', amountRubles: 300 })
    })

    expect(mockTip).toHaveBeenCalledWith('b1', { amountRubles: 300 })
  })

  it('shows success toast when no confirmationUrl', async () => {
    mockTip.mockResolvedValue({ data: { success: true, data: { paymentId: 'p1', confirmationUrl: null, status: 'PENDING', amountRubles: 300 } } } as never)

    const { result } = renderHook(() => useTipMaster(), { wrapper })

    await act(async () => {
      result.current.mutate({ bookingId: 'b1', amountRubles: 300 })
    })

    // Wait for onSuccess
    await vi.waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith('Спасибо за чаевые!')
    })
  })
})
