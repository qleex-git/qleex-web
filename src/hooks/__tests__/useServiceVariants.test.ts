import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'

vi.mock('@/lib/api', () => ({
  mastersApi: {
    createVariant: vi.fn(),
    updateVariant: vi.fn(),
    deleteVariant: vi.fn(),
  },
}))

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

import { useCreateVariant, useUpdateVariant, useDeleteVariant } from '../useServiceVariants'
import { mastersApi } from '@/lib/api'
import { toast } from 'sonner'

let qc: QueryClient
function wrapper({ children }: { children: React.ReactNode }) {
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => {
  vi.clearAllMocks()
  qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
})

describe('useCreateVariant', () => {
  it('creates and shows success toast', async () => {
    vi.mocked(mastersApi.createVariant).mockResolvedValue({} as never)
    const { result } = renderHook(() => useCreateVariant(), { wrapper })
    await act(async () => {
      await result.current.mutateAsync({ serviceId: 's1', data: { name: 'VIP', price: 2000, durationMinutes: 90 } })
    })
    expect(mastersApi.createVariant).toHaveBeenCalledWith('s1', { name: 'VIP', price: 2000, durationMinutes: 90 })
    expect(toast.success).toHaveBeenCalledWith('Вариант добавлен')
  })

  it('shows error toast on failure', async () => {
    vi.mocked(mastersApi.createVariant).mockRejectedValue(new Error('fail'))
    const { result } = renderHook(() => useCreateVariant(), { wrapper })
    await act(async () => {
      try { await result.current.mutateAsync({ serviceId: 's1', data: { name: 'x', price: 0, durationMinutes: 0 } }) } catch { /* expected */ }
    })
    expect(toast.error).toHaveBeenCalledWith('Не удалось добавить вариант')
  })
})

describe('useUpdateVariant', () => {
  it('updates and shows success toast', async () => {
    vi.mocked(mastersApi.updateVariant).mockResolvedValue({} as never)
    const { result } = renderHook(() => useUpdateVariant(), { wrapper })
    await act(async () => {
      await result.current.mutateAsync({ serviceId: 's1', variantId: 'v1', data: { name: 'X', price: 1, durationMinutes: 30 } })
    })
    expect(mastersApi.updateVariant).toHaveBeenCalledWith('s1', 'v1', { name: 'X', price: 1, durationMinutes: 30 })
    expect(toast.success).toHaveBeenCalledWith('Вариант обновлён')
  })
})

describe('useDeleteVariant', () => {
  it('deletes and shows success toast', async () => {
    vi.mocked(mastersApi.deleteVariant).mockResolvedValue({} as never)
    const { result } = renderHook(() => useDeleteVariant(), { wrapper })
    await act(async () => {
      await result.current.mutateAsync({ serviceId: 's1', variantId: 'v1' })
    })
    expect(mastersApi.deleteVariant).toHaveBeenCalledWith('s1', 'v1')
    expect(toast.success).toHaveBeenCalledWith('Вариант удалён')
  })
})
