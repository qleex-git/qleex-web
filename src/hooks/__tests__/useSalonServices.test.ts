import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'

vi.mock('@/lib/api', () => ({
  salonServicesApi: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
}))

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock('@/lib/handle-mutation-error', () => ({ handleMutationError: vi.fn() }))

import {
  useSalonServices,
  useCreateSalonService,
  useUpdateSalonService,
  useDeleteSalonService,
} from '../useSalonServices'
import { salonServicesApi } from '@/lib/api'
import { toast } from 'sonner'
import { handleMutationError } from '@/lib/handle-mutation-error'

let qc: QueryClient
function wrapper({ children }: { children: React.ReactNode }) {
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => {
  vi.clearAllMocks()
  qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
})

const mkResp = (data: unknown) => ({ data: { data } } as never)

describe('useSalonServices', () => {
  it('fetches services list', async () => {
    vi.mocked(salonServicesApi.list).mockResolvedValue(mkResp([{ id: 'svc1' }]))
    const { result } = renderHook(() => useSalonServices(), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual([{ id: 'svc1' }])
  })
})

describe('useCreateSalonService', () => {
  it('creates and shows success toast', async () => {
    vi.mocked(salonServicesApi.create).mockResolvedValue({} as never)
    const { result } = renderHook(() => useCreateSalonService(), { wrapper })
    await act(async () => {
      await result.current.mutateAsync({ title: 'Стрижка', price: 1500, durationMinutes: 60 })
    })
    expect(toast.success).toHaveBeenCalledWith('Услуга добавлена')
  })

  it('delegates to handleMutationError on failure', async () => {
    const err = new Error('fail')
    vi.mocked(salonServicesApi.create).mockRejectedValue(err)
    const { result } = renderHook(() => useCreateSalonService(), { wrapper })
    await act(async () => {
      try { await result.current.mutateAsync({ title: 'x', price: 0, durationMinutes: 0 }) } catch { /* expected */ }
    })
    expect(handleMutationError).toHaveBeenCalledWith(err)
  })
})

describe('useUpdateSalonService', () => {
  it('updates with id stripped from body', async () => {
    vi.mocked(salonServicesApi.update).mockResolvedValue({} as never)
    const { result } = renderHook(() => useUpdateSalonService(), { wrapper })
    await act(async () => {
      await result.current.mutateAsync({ id: 'svc1', title: 'X', price: 100, durationMinutes: 30 } as never)
    })
    expect(salonServicesApi.update).toHaveBeenCalledWith('svc1', { title: 'X', price: 100, durationMinutes: 30 })
    expect(toast.success).toHaveBeenCalledWith('Услуга обновлена')
  })
})

describe('useDeleteSalonService', () => {
  it('deletes and shows success toast', async () => {
    vi.mocked(salonServicesApi.delete).mockResolvedValue({} as never)
    const { result } = renderHook(() => useDeleteSalonService(), { wrapper })
    await act(async () => {
      await result.current.mutateAsync('svc1')
    })
    expect(salonServicesApi.delete).toHaveBeenCalledWith('svc1')
    expect(toast.success).toHaveBeenCalledWith('Услуга удалена')
  })
})
