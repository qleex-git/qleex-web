import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'

vi.mock('@/lib/api', () => ({
  bookingsApi: { calendarList: vi.fn() },
}))

import {
  useCalendarBookings,
  useInvalidateCalendar,
  getWeekKey,
  getWeekRangeISO,
} from '../useCalendarBookings'
import { bookingsApi } from '@/lib/api'

let qc: QueryClient
function wrapper({ children }: { children: React.ReactNode }) {
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => {
  vi.clearAllMocks()
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
})

const mkResp = (data: unknown) => ({ data: { data } } as never)

describe('getWeekKey', () => {
  it('returns YYYY-MM-DD format', () => {
    const key = getWeekKey(new Date('2025-06-15T12:00:00Z'))
    expect(key).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('different days in same week return same key', () => {
    // Tuesday and Friday of the same week should produce identical keys
    const k1 = getWeekKey(new Date('2025-06-10T12:00:00Z'))
    const k2 = getWeekKey(new Date('2025-06-13T12:00:00Z'))
    expect(k1).toBe(k2)
  })

  it('different weeks return different keys', () => {
    const k1 = getWeekKey(new Date('2025-06-10T12:00:00Z'))
    const k2 = getWeekKey(new Date('2025-06-17T12:00:00Z'))
    expect(k1).not.toBe(k2)
  })
})

describe('getWeekRangeISO', () => {
  it('returns Monday-to-Monday ISO range', () => {
    const { from, to } = getWeekRangeISO(new Date('2025-06-15T12:00:00Z'))
    expect(from).toMatch(/T\d{2}:00:00/) // start of day
    expect(to).toMatch(/T\d{2}:00:00/)
    // 7 days apart
    const diffMs = new Date(to).getTime() - new Date(from).getTime()
    expect(diffMs).toBe(7 * 24 * 60 * 60 * 1000)
  })
})

describe('useCalendarBookings', () => {
  it('fetches bookings for the week containing selectedDate', async () => {
    vi.mocked(bookingsApi.calendarList).mockResolvedValue(mkResp([{ id: 'b1' }]))
    const { result } = renderHook(() => useCalendarBookings(new Date('2025-06-15T12:00:00Z')), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(bookingsApi.calendarList).toHaveBeenCalled()
  })

  it('returns empty array when data null', async () => {
    vi.mocked(bookingsApi.calendarList).mockResolvedValue(mkResp(null))
    const { result } = renderHook(() => useCalendarBookings(new Date('2025-06-15T12:00:00Z')), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual([])
  })

  it('disabled when enabled=false', () => {
    const { result } = renderHook(() => useCalendarBookings(new Date(), false), { wrapper })
    expect(result.current.fetchStatus).toBe('idle')
  })
})

describe('useInvalidateCalendar', () => {
  it('returns a function that invalidates calendar queries', async () => {
    const invalidateSpy = vi.spyOn(qc, 'invalidateQueries')
    const { result } = renderHook(() => useInvalidateCalendar(), { wrapper })
    act(() => result.current())
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['calendarBookings'] })
  })
})
