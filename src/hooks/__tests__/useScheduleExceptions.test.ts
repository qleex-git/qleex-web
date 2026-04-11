import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'

vi.mock('@/lib/api', () => ({
  mastersApi: {
    getScheduleExceptions: vi.fn(),
    addScheduleException: vi.fn(),
    deleteScheduleException: vi.fn(),
  },
}))

import {
  useScheduleExceptions,
  useUpsertScheduleException,
  useDeleteScheduleException,
} from '../useScheduleExceptions'
import { mastersApi } from '@/lib/api'

let qc: QueryClient
function wrapper({ children }: { children: React.ReactNode }) {
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => {
  vi.clearAllMocks()
  qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
})

const mkResp = (data: unknown) => ({ data: { data } } as never)

describe('useScheduleExceptions', () => {
  it('returns array on success', async () => {
    vi.mocked(mastersApi.getScheduleExceptions).mockResolvedValue(mkResp([{ id: 'e1', date: '2025-06-15' }]))
    const { result } = renderHook(() => useScheduleExceptions(), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toHaveLength(1)
  })

  it('defaults to empty array when data null', async () => {
    vi.mocked(mastersApi.getScheduleExceptions).mockResolvedValue(mkResp(null))
    const { result } = renderHook(() => useScheduleExceptions(), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual([])
  })
})

describe('useUpsertScheduleException', () => {
  it('calls api and invalidates queries on success', async () => {
    vi.mocked(mastersApi.addScheduleException).mockResolvedValue(mkResp({ id: 'e2' }))
    const invalidateSpy = vi.spyOn(qc, 'invalidateQueries')

    const { result } = renderHook(() => useUpsertScheduleException(), { wrapper })
    await act(async () => {
      await result.current.mutateAsync({ date: '2025-06-15', type: 'DAY_OFF' } as never)
    })

    expect(mastersApi.addScheduleException).toHaveBeenCalled()
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['master', 'schedule-exceptions'] })
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['master', 'me'] })
  })
})

describe('useDeleteScheduleException', () => {
  it('calls api and invalidates queries on success', async () => {
    vi.mocked(mastersApi.deleteScheduleException).mockResolvedValue({} as never)
    const invalidateSpy = vi.spyOn(qc, 'invalidateQueries')

    const { result } = renderHook(() => useDeleteScheduleException(), { wrapper })
    await act(async () => {
      await result.current.mutateAsync('e1')
    })

    expect(mastersApi.deleteScheduleException).toHaveBeenCalledWith('e1')
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['master', 'schedule-exceptions'] })
  })
})
