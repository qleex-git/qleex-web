import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'
import { toast } from 'sonner'

vi.mock('@/lib/api', () => ({
  bookingsApi: { move: vi.fn() },
}))
vi.mock('@/lib/haptics', () => ({ hapticSuccess: vi.fn() }))
vi.mock('@/lib/device-id', () => ({ getDeviceId: () => 'dev-123' }))
vi.mock('@/stores/auth', () => ({
  useAuthStore: { getState: () => ({ accessToken: 'tok-abc' }) },
}))

import { useDeferredMove } from '../useDeferredMove'
import { _resetBookingLockForTests } from '@/hooks/useBookingLock'
import { bookingsApi } from '@/lib/api'

const mockMove = vi.mocked(bookingsApi.move)

// Mirror production: useCalendarBookings stores under ['calendarBookings', weekKey];
// the hook reads/writes via prefix-matching getQueriesData, so use the scoped key.
const CAL_KEY = ['calendarBookings', '2099-01-15'] as const
// Real bookings are UUIDs; flushMoveBeacon fails closed on a non-UUID id, so the
// fixture must use a valid v4 UUID to exercise the keepalive path.
const BID = '11111111-1111-4111-8111-111111111111'

let queryClient: QueryClient

function wrapper({ children }: { children: React.ReactNode }) {
  return React.createElement(QueryClientProvider, { client: queryClient }, children)
}

function seedCalendar() {
  queryClient.setQueryData(CAL_KEY, [
    { id: BID, startsAt: '2099-01-15T09:00:00.000Z', endsAt: '2099-01-15T10:00:00.000Z' },
  ])
}

function calStart(): string | undefined {
  const data = queryClient.getQueryData<{ id: string; startsAt: string }[]>(CAL_KEY)
  return data?.[0]?.startsAt
}

beforeEach(() => {
  vi.clearAllMocks()
  _resetBookingLockForTests() // module-level lock maps leak across cases otherwise
  vi.useFakeTimers()
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  mockMove.mockResolvedValue({ data: { success: true, data: { id: BID } } } as never)
})

afterEach(() => {
  vi.runOnlyPendingTimers()
  vi.useRealTimers()
})

describe('useDeferredMove', () => {
  it('applies the move optimistically and does NOT call the API before the undo window', () => {
    seedCalendar()
    const { result } = renderHook(() => useDeferredMove(5000), { wrapper })

    act(() => {
      result.current.enqueueMove({
        bookingId: BID,
        startsAt: '2099-01-15T11:00:00.000Z',
        notifyClient: true,
      })
    })

    // Block jumped to 11:00 instantly; API untouched; undo toast shown.
    expect(calStart()).toBe('2099-01-15T11:00:00.000Z')
    expect(mockMove).not.toHaveBeenCalled()
    expect(toast.success).toHaveBeenCalledWith('Запись перенесена', expect.objectContaining({
      action: expect.objectContaining({ label: 'Отменить' }),
      duration: 5000,
    }))
  })

  it('commits to the API with a moveId + notifyClient after the window elapses', async () => {
    seedCalendar()
    const { result } = renderHook(() => useDeferredMove(5000), { wrapper })

    act(() => {
      result.current.enqueueMove({ bookingId: BID, startsAt: '2099-01-15T11:00:00.000Z', notifyClient: false })
    })
    await act(async () => { await vi.advanceTimersByTimeAsync(5000) })

    expect(mockMove).toHaveBeenCalledTimes(1)
    const [bookingId, payload] = mockMove.mock.calls[0]!
    expect(bookingId).toBe(BID)
    expect(payload).toMatchObject({ startsAt: '2099-01-15T11:00:00.000Z', notifyClient: false })
    expect(typeof payload.moveId).toBe('string')
    expect(payload.moveId.length).toBeGreaterThan(0)
  })

  it('undo before the window restores the original time and never calls the API', () => {
    seedCalendar()
    const { result } = renderHook(() => useDeferredMove(5000), { wrapper })

    act(() => {
      result.current.enqueueMove({ bookingId: BID, startsAt: '2099-01-15T11:00:00.000Z', notifyClient: true })
    })
    expect(calStart()).toBe('2099-01-15T11:00:00.000Z')

    act(() => { result.current.undo(BID) })
    // Reverted to 09:00; timer fully cancelled.
    expect(calStart()).toBe('2099-01-15T09:00:00.000Z')

    act(() => { vi.advanceTimersByTime(10_000) })
    expect(mockMove).not.toHaveBeenCalled()
  })

  it('reverts + warns on a post-buffer 409 (a client grabbed the slot)', async () => {
    seedCalendar()
    const conflict = Object.assign(new Error('conflict'), { isAxiosError: true, response: { status: 409 } })
    mockMove.mockRejectedValue(conflict)

    const { result } = renderHook(() => useDeferredMove(5000), { wrapper })
    act(() => {
      result.current.enqueueMove({ bookingId: BID, startsAt: '2099-01-15T11:00:00.000Z', notifyClient: true })
    })
    await act(async () => { await vi.advanceTimersByTimeAsync(5000) })

    expect(calStart()).toBe('2099-01-15T09:00:00.000Z')
    expect(toast.error).toHaveBeenCalledWith('Слот занят, перенос отменён')
  })

  it('flushes via fetch(keepalive) with the Bearer header when the tab is hidden', () => {
    seedCalendar()
    const fetchSpy = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('fetch', fetchSpy)

    const { result } = renderHook(() => useDeferredMove(5000), { wrapper })
    act(() => {
      result.current.enqueueMove({ bookingId: BID, startsAt: '2099-01-15T11:00:00.000Z', notifyClient: true })
    })

    act(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
    })

    expect(fetchSpy).toHaveBeenCalledTimes(1)
    const [url, init] = fetchSpy.mock.calls[0]!
    expect(url).toContain(`/app/bookings/${BID}/move`)
    expect(init.keepalive).toBe(true)
    expect(init.headers.Authorization).toBe('Bearer tok-abc')
    expect(init.headers['X-Device-Id']).toBe('dev-123')
    // The timer must NOT also fire (cleared by the flush) → no double commit.
    act(() => { vi.advanceTimersByTime(10_000) })
    expect(mockMove).not.toHaveBeenCalled()

    vi.unstubAllGlobals()
  })

  it('also flushes via keepalive on pagehide', () => {
    seedCalendar()
    const fetchSpy = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('fetch', fetchSpy)

    const { result } = renderHook(() => useDeferredMove(5000), { wrapper })
    act(() => {
      result.current.enqueueMove({ bookingId: BID, startsAt: '2099-01-15T11:00:00.000Z', notifyClient: true })
    })

    act(() => { window.dispatchEvent(new Event('pagehide')) })

    expect(fetchSpy).toHaveBeenCalledTimes(1)
    expect(fetchSpy.mock.calls[0]![1].keepalive).toBe(true)
    act(() => { vi.advanceTimersByTime(10_000) })
    expect(mockMove).not.toHaveBeenCalled()

    vi.unstubAllGlobals()
  })

  it('commits via the API when the component unmounts mid-window (e.g. day→week switch)', async () => {
    seedCalendar()
    const { result, unmount } = renderHook(() => useDeferredMove(5000), { wrapper })
    act(() => {
      result.current.enqueueMove({ bookingId: BID, startsAt: '2099-01-15T11:00:00.000Z', notifyClient: true })
    })
    expect(mockMove).not.toHaveBeenCalled()

    await act(async () => { unmount() })

    expect(mockMove).toHaveBeenCalledTimes(1)
    expect(mockMove.mock.calls[0]![0]).toBe(BID)
  })

  it('coalesces a re-drag, keeping the ORIGINAL snapshot so undo reverts to pre-drag', () => {
    seedCalendar()
    const { result } = renderHook(() => useDeferredMove(5000), { wrapper })

    act(() => {
      result.current.enqueueMove({ bookingId: BID, startsAt: '2099-01-15T11:00:00.000Z', notifyClient: true })
    })
    act(() => {
      result.current.enqueueMove({ bookingId: BID, startsAt: '2099-01-15T13:00:00.000Z', notifyClient: true })
    })
    expect(calStart()).toBe('2099-01-15T13:00:00.000Z')

    act(() => { result.current.undo(BID) })
    expect(calStart()).toBe('2099-01-15T09:00:00.000Z')
  })
})
