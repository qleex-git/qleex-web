import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'

vi.mock('@/lib/api', () => ({
  packagesApi: {
    myMasterPackages: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
}))

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

import { useMasterPackages, useCreatePackage, useUpdatePackage, useDeletePackage } from '../useMasterPackages'
import { packagesApi } from '@/lib/api'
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

describe('useMasterPackages', () => {
  it('fetches packages list', async () => {
    vi.mocked(packagesApi.myMasterPackages).mockResolvedValue(mkResp([{ id: 'p1' }]))
    const { result } = renderHook(() => useMasterPackages(), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toHaveLength(1)
  })

  it('returns empty array when data null', async () => {
    vi.mocked(packagesApi.myMasterPackages).mockResolvedValue(mkResp(null))
    const { result } = renderHook(() => useMasterPackages(), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual([])
  })
})

describe('useCreatePackage', () => {
  it('creates and shows success toast', async () => {
    vi.mocked(packagesApi.create).mockResolvedValue({} as never)
    const { result } = renderHook(() => useCreatePackage(), { wrapper })
    await act(async () => {
      await result.current.mutateAsync({ serviceId: 's1', name: 'P', sessionsTotal: 5, price: 1000, validDays: 90 })
    })
    expect(toast.success).toHaveBeenCalledWith('Пакет создан')
  })

  it('error toast on failure', async () => {
    vi.mocked(packagesApi.create).mockRejectedValue(new Error('fail'))
    const { result } = renderHook(() => useCreatePackage(), { wrapper })
    await act(async () => {
      try { await result.current.mutateAsync({ serviceId: 's1', name: 'P', sessionsTotal: 5, price: 1000, validDays: 90 }) } catch { /* expected */ }
    })
    expect(toast.error).toHaveBeenCalledWith('Не удалось создать пакет')
  })
})

describe('useUpdatePackage', () => {
  it('updates and shows success toast', async () => {
    vi.mocked(packagesApi.update).mockResolvedValue({} as never)
    const { result } = renderHook(() => useUpdatePackage(), { wrapper })
    await act(async () => {
      await result.current.mutateAsync({ id: 'p1', data: { serviceId: 's1', name: 'P', sessionsTotal: 5, price: 1000, validDays: 90 } })
    })
    expect(packagesApi.update).toHaveBeenCalledWith('p1', expect.any(Object))
    expect(toast.success).toHaveBeenCalledWith('Пакет обновлён')
  })
})

describe('useDeletePackage', () => {
  it('deletes and shows success toast', async () => {
    vi.mocked(packagesApi.delete).mockResolvedValue({} as never)
    const { result } = renderHook(() => useDeletePackage(), { wrapper })
    await act(async () => {
      await result.current.mutateAsync('p1')
    })
    expect(packagesApi.delete).toHaveBeenCalledWith('p1')
    expect(toast.success).toHaveBeenCalledWith('Пакет удалён')
  })
})
