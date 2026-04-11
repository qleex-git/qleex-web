import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'

vi.mock('@/lib/api', () => ({
  mastersApi: {
    listTimeBlocks: vi.fn(),
    createTimeBlock: vi.fn(),
    deleteTimeBlock: vi.fn(),
  },
}))

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

import { useTimeBlocks, useCreateTimeBlock, useDeleteTimeBlock } from '../useTimeBlocks'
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

const mkResp = (data: unknown) => ({ data: { data } } as never)

describe('useTimeBlocks', () => {
  it('disabled when from or to is empty', () => {
    const { result } = renderHook(() => useTimeBlocks('', ''), { wrapper })
    expect(result.current.fetchStatus).toBe('idle')
  })

  it('fetches when both from and to provided', async () => {
    vi.mocked(mastersApi.listTimeBlocks).mockResolvedValue(mkResp([{ id: 'tb1' }]))
    const { result } = renderHook(() => useTimeBlocks('2025-06-01T00:00:00Z', '2025-06-02T00:00:00Z'), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(mastersApi.listTimeBlocks).toHaveBeenCalledWith('2025-06-01T00:00:00Z', '2025-06-02T00:00:00Z')
  })
})

describe('useCreateTimeBlock', () => {
  it('creates and shows success toast', async () => {
    vi.mocked(mastersApi.createTimeBlock).mockResolvedValue({} as never)

    const { result } = renderHook(() => useCreateTimeBlock(), { wrapper })
    await act(async () => {
      await result.current.mutateAsync({ startsAt: 'a', endsAt: 'b' })
    })

    expect(toast.success).toHaveBeenCalledWith('Время заблокировано')
  })

  it('shows error toast on failure', async () => {
    vi.mocked(mastersApi.createTimeBlock).mockRejectedValue(new Error('fail'))
    const { result } = renderHook(() => useCreateTimeBlock(), { wrapper })
    await act(async () => {
      try { await result.current.mutateAsync({ startsAt: 'a', endsAt: 'b' }) } catch { /* expected */ }
    })
    expect(toast.error).toHaveBeenCalledWith('Ошибка блокировки')
  })
})

describe('useDeleteTimeBlock', () => {
  it('deletes and shows success toast', async () => {
    vi.mocked(mastersApi.deleteTimeBlock).mockResolvedValue({} as never)

    const { result } = renderHook(() => useDeleteTimeBlock(), { wrapper })
    await act(async () => {
      await result.current.mutateAsync('tb1')
    })

    expect(mastersApi.deleteTimeBlock).toHaveBeenCalledWith('tb1')
    expect(toast.success).toHaveBeenCalledWith('Блокировка удалена')
  })
})
