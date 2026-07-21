import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'

vi.mock('@/lib/api', () => ({
  salonMastersApi: {
    getExceptions: vi.fn(),
    upsertException: vi.fn(),
    deleteException: vi.fn(),
    setVacation: vi.fn(),
    setBuffer: vi.fn(),
    setSlotStep: vi.fn(),
    getTimeBlocks: vi.fn(),
    createTimeBlock: vi.fn(),
    deleteTimeBlock: vi.fn(),
    getStats: vi.fn(),
  },
}))

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

import {
  useSalonMasterExceptions,
  useUpsertSalonMasterException,
  useDeleteSalonMasterException,
  useSetSalonMasterVacation,
  useSetSalonMasterBuffer,
  useSetSalonMasterSlotStep,
  useSalonMasterTimeBlocks,
  useCreateSalonMasterTimeBlock,
  useDeleteSalonMasterTimeBlock,
  useSalonMasterDetailStats,
} from '../useSalonMasterSchedule'
import { salonMastersApi } from '@/lib/api'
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
const SM_ID = 'sm1'

describe('useSalonMasterExceptions', () => {
  it('fetches exceptions', async () => {
    vi.mocked(salonMastersApi.getExceptions).mockResolvedValue(mkResp([{ id: 'e1' }]))
    const { result } = renderHook(() => useSalonMasterExceptions(SM_ID), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(salonMastersApi.getExceptions).toHaveBeenCalledWith(SM_ID)
  })
})

describe('useUpsertSalonMasterException', () => {
  it('upserts and shows success toast', async () => {
    vi.mocked(salonMastersApi.upsertException).mockResolvedValue(mkResp({ id: 'e2' }))
    const { result } = renderHook(() => useUpsertSalonMasterException(SM_ID), { wrapper })
    await act(async () => {
      await result.current.mutateAsync({ date: '2025-06-15', type: 'DAY_OFF' } as never)
    })
    expect(toast.success).toHaveBeenCalledWith('Исключение сохранено')
  })

  it('error toast on failure', async () => {
    vi.mocked(salonMastersApi.upsertException).mockRejectedValue(new Error('fail'))
    const { result } = renderHook(() => useUpsertSalonMasterException(SM_ID), { wrapper })
    await act(async () => {
      try { await result.current.mutateAsync({ date: 'x', type: 'DAY_OFF' } as never) } catch { /* expected */ }
    })
    expect(toast.error).toHaveBeenCalledWith('Не удалось сохранить исключение')
  })
})

describe('useDeleteSalonMasterException', () => {
  it('deletes and shows success toast', async () => {
    vi.mocked(salonMastersApi.deleteException).mockResolvedValue({} as never)
    const { result } = renderHook(() => useDeleteSalonMasterException(SM_ID), { wrapper })
    await act(async () => {
      await result.current.mutateAsync('e1')
    })
    expect(salonMastersApi.deleteException).toHaveBeenCalledWith(SM_ID, 'e1')
    expect(toast.success).toHaveBeenCalledWith('Исключение удалено')
  })
})

describe('useSetSalonMasterVacation', () => {
  it('reports affected bookings count when > 0', async () => {
    vi.mocked(salonMastersApi.setVacation).mockResolvedValue(mkResp({ affectedBookingsCount: 3 }))
    const { result } = renderHook(() => useSetSalonMasterVacation(SM_ID), { wrapper })
    await act(async () => {
      await result.current.mutateAsync({ vacationStart: 'a', vacationEnd: 'b' } as never)
    })
    expect(toast.success).toHaveBeenCalledWith(expect.stringContaining('3'))
  })

  it('shows generic success when no affected bookings', async () => {
    vi.mocked(salonMastersApi.setVacation).mockResolvedValue(mkResp({ affectedBookingsCount: 0 }))
    const { result } = renderHook(() => useSetSalonMasterVacation(SM_ID), { wrapper })
    await act(async () => {
      await result.current.mutateAsync({ vacationStart: 'a', vacationEnd: 'b' } as never)
    })
    expect(toast.success).toHaveBeenCalledWith('Отпуск обновлён')
  })
})

describe('useSetSalonMasterBuffer', () => {
  it('sets buffer minutes', async () => {
    vi.mocked(salonMastersApi.setBuffer).mockResolvedValue(mkResp({}))
    const { result } = renderHook(() => useSetSalonMasterBuffer(SM_ID), { wrapper })
    await act(async () => {
      await result.current.mutateAsync(15)
    })
    expect(salonMastersApi.setBuffer).toHaveBeenCalledWith(SM_ID, 15)
  })
})

describe('useSetSalonMasterSlotStep', () => {
  it('sends step and type together to the salon-master endpoint', async () => {
    vi.mocked(salonMastersApi.setSlotStep).mockResolvedValue(mkResp({}))
    const { result } = renderHook(() => useSetSalonMasterSlotStep(SM_ID), { wrapper })
    await act(async () => {
      await result.current.mutateAsync({ slotStepMinutes: 30, slotType: 'PACKED' })
    })
    expect(salonMastersApi.setSlotStep).toHaveBeenCalledWith(SM_ID, { slotStepMinutes: 30, slotType: 'PACKED' })
    expect(toast.success).toHaveBeenCalledWith('Настройки слотов сохранены')
  })

  it('surfaces a failure instead of silently keeping the old value on screen', async () => {
    vi.mocked(salonMastersApi.setSlotStep).mockRejectedValue(new Error('400'))
    const { result } = renderHook(() => useSetSalonMasterSlotStep(SM_ID), { wrapper })
    await act(async () => {
      try { await result.current.mutateAsync({ slotStepMinutes: 30 }) } catch { /* expected */ }
    })
    expect(toast.error).toHaveBeenCalledWith('Не удалось сохранить настройки слотов')
  })
})

describe('useSalonMasterTimeBlocks', () => {
  it('fetches time blocks for window', async () => {
    vi.mocked(salonMastersApi.getTimeBlocks).mockResolvedValue(mkResp([{ id: 'tb1' }]))
    const { result } = renderHook(() => useSalonMasterTimeBlocks(SM_ID, 'a', 'b'), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(salonMastersApi.getTimeBlocks).toHaveBeenCalledWith(SM_ID, 'a', 'b')
  })
})

describe('useCreateSalonMasterTimeBlock', () => {
  it('creates block and shows success', async () => {
    vi.mocked(salonMastersApi.createTimeBlock).mockResolvedValue(mkResp({ id: 'tb2' }))
    const { result } = renderHook(() => useCreateSalonMasterTimeBlock(SM_ID), { wrapper })
    await act(async () => {
      await result.current.mutateAsync({ startsAt: 'a', endsAt: 'b' })
    })
    expect(toast.success).toHaveBeenCalledWith('Блок времени создан')
  })
})

describe('useDeleteSalonMasterTimeBlock', () => {
  it('deletes block and shows success', async () => {
    vi.mocked(salonMastersApi.deleteTimeBlock).mockResolvedValue({} as never)
    const { result } = renderHook(() => useDeleteSalonMasterTimeBlock(SM_ID), { wrapper })
    await act(async () => {
      await result.current.mutateAsync('tb1')
    })
    expect(toast.success).toHaveBeenCalledWith('Блок времени удалён')
  })
})

describe('useSalonMasterDetailStats', () => {
  it('fetches stats', async () => {
    vi.mocked(salonMastersApi.getStats).mockResolvedValue(mkResp({ totalBookings: 10 }))
    const { result } = renderHook(() => useSalonMasterDetailStats(SM_ID, 'a', 'b'), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
  })
})
