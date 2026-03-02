import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'
import { toast } from 'sonner'

vi.mock('@/lib/api', () => ({
  bookingsApi: {
    list: vi.fn(),
    create: vi.fn(),
    cancel: vi.fn(),
    confirm: vi.fn(),
    complete: vi.fn(),
    noShow: vi.fn(),
  },
}))

vi.mock('@/lib/analytics', () => ({
  track: vi.fn(),
}))

vi.mock('@/lib/haptics', () => ({
  hapticSuccess: vi.fn(),
}))

import {
  useBookings,
  useCreateBooking,
  useCancelBooking,
  useConfirmBooking,
  useCompleteBooking,
  useNoShow,
} from '../useBookings'
import { bookingsApi } from '@/lib/api'

const mockList = vi.mocked(bookingsApi.list)
const mockCreate = vi.mocked(bookingsApi.create)
const mockCancel = vi.mocked(bookingsApi.cancel)
const mockConfirm = vi.mocked(bookingsApi.confirm)
const mockComplete = vi.mocked(bookingsApi.complete)
const mockNoShow = vi.mocked(bookingsApi.noShow)

let queryClient: QueryClient

function wrapper({ children }: { children: React.ReactNode }) {
  return React.createElement(QueryClientProvider, { client: queryClient }, children)
}

beforeEach(() => {
  vi.clearAllMocks()
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
})

describe('useBookings', () => {
  it('fetches bookings list', async () => {
    mockList.mockResolvedValue({
      data: { success: true, data: [{ id: 'b1', status: 'PENDING' }] },
    } as never)

    const { result } = renderHook(() => useBookings(), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual([{ id: 'b1', status: 'PENDING' }])
  })

  it('returns empty array when data is null', async () => {
    mockList.mockResolvedValue({ data: { success: true, data: null } } as never)
    const { result } = renderHook(() => useBookings(), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual([])
  })

  it('respects enabled flag', () => {
    const { result } = renderHook(() => useBookings(false), { wrapper })
    expect(result.current.fetchStatus).toBe('idle')
  })
})

describe('useCreateBooking', () => {
  it('creates booking and shows success toast', async () => {
    mockCreate.mockResolvedValue({ data: { success: true, data: { id: 'b1' } } } as never)

    const { result } = renderHook(() => useCreateBooking(), { wrapper })
    await act(async () => {
      await result.current.mutateAsync({
        masterId: 'm1',
        serviceId: 's1',
        startsAt: '2099-01-15T10:00:00Z',
      })
    })
    expect(mockCreate).toHaveBeenCalled()
    expect(toast.success).toHaveBeenCalledWith('Запись создана!')
  })

  it('shows error toast on failure', async () => {
    mockCreate.mockRejectedValue(new Error('fail'))

    const { result } = renderHook(() => useCreateBooking(), { wrapper })
    await act(async () => {
      await result.current.mutateAsync({
        masterId: 'm1',
        serviceId: 's1',
        startsAt: '2099-01-15T10:00:00Z',
      }).catch(() => {})
    })
    expect(toast.error).toHaveBeenCalledWith('Не удалось создать запись')
  })
})

describe('useCancelBooking', () => {
  it('cancels booking and invalidates cache', async () => {
    mockCancel.mockResolvedValue({ data: { success: true, data: { id: 'b1', status: 'CANCELLED' } } } as never)
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')

    const { result } = renderHook(() => useCancelBooking(), { wrapper })
    await act(async () => {
      result.current.mutate({ id: 'b1', reason: 'changed plans' })
    })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(mockCancel).toHaveBeenCalledWith('b1', 'changed plans')
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['bookings'] })
  })

  it('shows error toast on failure', async () => {
    mockCancel.mockRejectedValue(new Error('fail'))

    const { result } = renderHook(() => useCancelBooking(), { wrapper })
    await act(async () => {
      result.current.mutate({ id: 'b1' })
    })
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(toast.error).toHaveBeenCalledWith('Не удалось отменить. Проверьте соединение.')
  })
})

describe('useConfirmBooking', () => {
  it('confirms booking and invalidates cache', async () => {
    mockConfirm.mockResolvedValue({ data: { success: true } } as never)
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')

    const { result } = renderHook(() => useConfirmBooking(), { wrapper })
    await act(async () => {
      result.current.mutate('b1')
    })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(mockConfirm).toHaveBeenCalledWith('b1')
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['bookings'] })
  })
})

describe('useCompleteBooking', () => {
  it('completes booking and invalidates cache', async () => {
    mockComplete.mockResolvedValue({ data: { success: true } } as never)
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')

    const { result } = renderHook(() => useCompleteBooking(), { wrapper })
    await act(async () => {
      result.current.mutate('b1')
    })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(mockComplete).toHaveBeenCalledWith('b1')
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['bookings'] })
  })
})

describe('useNoShow', () => {
  it('marks no-show and invalidates cache', async () => {
    mockNoShow.mockResolvedValue({ data: { success: true } } as never)
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')

    const { result } = renderHook(() => useNoShow(), { wrapper })
    await act(async () => {
      result.current.mutate('b1')
    })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(mockNoShow).toHaveBeenCalledWith('b1')
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['bookings'] })
  })
})
