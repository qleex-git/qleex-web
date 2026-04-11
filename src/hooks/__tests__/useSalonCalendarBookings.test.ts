import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'

vi.mock('@/lib/api', () => ({
  salonCalendarApi: {
    getCalendar: vi.fn(),
    assignMaster: vi.fn(),
  },
}))

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

import {
  useSalonCalendarBookings,
  useInvalidateSalonCalendar,
  useAssignSalonMaster,
} from '../useSalonCalendarBookings'
import { salonCalendarApi } from '@/lib/api'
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

describe('useSalonCalendarBookings', () => {
  it('fetches calendar for the week containing selectedDate', async () => {
    vi.mocked(salonCalendarApi.getCalendar).mockResolvedValue(mkResp({ bookings: [], unassigned: [] }))
    const { result } = renderHook(() => useSalonCalendarBookings(new Date('2025-06-15T12:00:00Z')), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(salonCalendarApi.getCalendar).toHaveBeenCalled()
  })

  it('disabled when enabled=false', () => {
    const { result } = renderHook(() => useSalonCalendarBookings(new Date(), false), { wrapper })
    expect(result.current.fetchStatus).toBe('idle')
  })
})

describe('useInvalidateSalonCalendar', () => {
  it('invalidates both salon and master calendar query keys', () => {
    const invalidateSpy = vi.spyOn(qc, 'invalidateQueries')
    const { result } = renderHook(() => useInvalidateSalonCalendar(), { wrapper })
    act(() => result.current())
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['salonCalendar'] })
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['calendarBookings'] })
  })
})

describe('useAssignSalonMaster', () => {
  it('assigns master and shows assign toast', async () => {
    vi.mocked(salonCalendarApi.assignMaster).mockResolvedValue({} as never)
    const { result } = renderHook(() => useAssignSalonMaster(), { wrapper })
    await act(async () => {
      await result.current.mutateAsync({ bookingId: 'b1', salonMasterId: 'sm1' })
    })
    expect(salonCalendarApi.assignMaster).toHaveBeenCalledWith('b1', 'sm1')
    expect(toast.success).toHaveBeenCalledWith('Мастер назначен')
  })

  it('shows unassigned toast when salonMasterId is null', async () => {
    vi.mocked(salonCalendarApi.assignMaster).mockResolvedValue({} as never)
    const { result } = renderHook(() => useAssignSalonMaster(), { wrapper })
    await act(async () => {
      await result.current.mutateAsync({ bookingId: 'b1', salonMasterId: null })
    })
    expect(toast.success).toHaveBeenCalledWith('Запись перемещена в нераспределённые')
  })

  it('error toast on failure', async () => {
    vi.mocked(salonCalendarApi.assignMaster).mockRejectedValue(new Error('fail'))
    const { result } = renderHook(() => useAssignSalonMaster(), { wrapper })
    await act(async () => {
      try { await result.current.mutateAsync({ bookingId: 'b1', salonMasterId: 'sm1' }) } catch { /* expected */ }
    })
    expect(toast.error).toHaveBeenCalledWith('Не удалось назначить мастера')
  })
})
