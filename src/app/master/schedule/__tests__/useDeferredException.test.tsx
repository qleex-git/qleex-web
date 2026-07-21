import { describe, it, expect, vi, beforeEach } from 'vitest'
import React from 'react'
import { renderHook, act, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const h = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
  dismiss: vi.fn(),
}))

vi.mock('sonner', () => ({ toast: { success: h.success, error: h.error, dismiss: h.dismiss } }))

import { useDeferredException, EXCEPTIONS_KEY } from '../useDeferredException'
import type { ExceptionEntry } from '../schedule-utils'

const DATE = '2026-08-14'
const OTHER = '2026-08-15'

function makeClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } })
}

function wrap(qc: QueryClient) {
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return React.createElement(QueryClientProvider, { client: qc }, children)
  }
}

const dayOff = (date: string, id = `e-${date}`): ExceptionEntry =>
  ({ id, date, type: 'DAY_OFF' }) as ExceptionEntry

const customHours = (date: string): ExceptionEntry =>
  ({ id: `pending-${date}`, date, type: 'CUSTOM_HOURS', startTime: '12:00', endTime: '18:00' }) as ExceptionEntry

/** Replace whatever sits on `date` with `entry` (the page's `optimisticEntry` shape). */
const put = (date: string, entry: ExceptionEntry) => (prev: ExceptionEntry[]) =>
  [...prev.filter((e) => e.date !== date), entry]

const drop = (date: string) => (prev: ExceptionEntry[]) => prev.filter((e) => e.date !== date)

beforeEach(() => vi.clearAllMocks())

describe('useDeferredException — a failed commit must not leave the optimistic lie standing', () => {
  it('restores the date to server truth and explains when the commit rejects', async () => {
    const qc = makeClient()
    qc.setQueryData<ExceptionEntry[]>(EXCEPTIONS_KEY, [dayOff(DATE)])
    const { result } = renderHook(() => useDeferredException(10), { wrapper: wrap(qc) })

    act(() => {
      result.current.enqueue({
        date: DATE,
        message: 'обычный рабочий день',
        optimistic: drop(DATE),
        commit: () => Promise.reject(new Error('boom')),
        errorMessage: 'Не удалось вернуть рабочий день',
      })
    })
    // Optimistically gone…
    expect(qc.getQueryData<ExceptionEntry[]>(EXCEPTIONS_KEY)).toEqual([])

    // …and back once the real DELETE fails, because the day IS still a day off.
    await waitFor(() => {
      expect(qc.getQueryData<ExceptionEntry[]>(EXCEPTIONS_KEY)).toEqual([dayOff(DATE)])
    })
    expect(h.error).toHaveBeenCalledWith(expect.stringContaining('Не удалось вернуть рабочий день'))
  })

  it('rolls back ONLY the failed date, leaving another date’s pending write intact', async () => {
    const qc = makeClient()
    qc.setQueryData<ExceptionEntry[]>(EXCEPTIONS_KEY, [dayOff(DATE)])
    const { result } = renderHook(() => useDeferredException(10_000), { wrapper: wrap(qc) })

    act(() => {
      result.current.enqueue({
        date: OTHER,
        message: 'выходной',
        optimistic: put(OTHER, dayOff(OTHER, `pending-${OTHER}`)),
        commit: () => new Promise(() => {}), // still in its undo window
      })
      result.current.enqueue({
        date: DATE,
        message: 'обычный рабочий день',
        optimistic: drop(DATE),
        commit: () => Promise.reject(new Error('boom')),
      })
    })
    act(() => { result.current.commitNow(DATE) })

    await waitFor(() => {
      const rows = qc.getQueryData<ExceptionEntry[]>(EXCEPTIONS_KEY) ?? []
      expect(rows.find((e) => e.date === DATE)).toEqual(dayOff(DATE))
    })
    const rows = qc.getQueryData<ExceptionEntry[]>(EXCEPTIONS_KEY) ?? []
    expect(rows.find((e) => e.date === OTHER)).toBeTruthy()
  })
})

describe('useDeferredException — coalescing two actions on one date must not flash the older one', () => {
  /**
   * Two decisions on one date inside the 5s window: «выходной», then «особые
   * часы». The first commits for real; its success invalidates the exceptions
   * query, and the refetch lands AFTER the second optimistic write. Without
   * re-application the server truth (still DAY_OFF) overwrites CUSTOM_HOURS and
   * the calendar shows the abandoned choice for as long as the window lasts.
   */
  it('survives a server refetch that lands after the second optimistic write', async () => {
    const qc = makeClient()
    // A real query entry, so a fetch dispatches a NON-manual success (what setQueryData can't fake).
    let served: ExceptionEntry[] = [dayOff(DATE)]
    await qc.fetchQuery({ queryKey: [...EXCEPTIONS_KEY], queryFn: async () => served })

    const { result } = renderHook(() => useDeferredException(10_000), { wrapper: wrap(qc) })

    const firstCommit = vi.fn(async () => { served = [dayOff(DATE)] })
    act(() => {
      result.current.enqueue({
        date: DATE, message: 'выходной',
        optimistic: put(DATE, dayOff(DATE, `pending-${DATE}`)),
        commit: firstCommit,
      })
      result.current.enqueue({
        date: DATE, message: 'особые часы',
        optimistic: put(DATE, customHours(DATE)),
        commit: async () => {},
      })
    })
    expect(firstCommit).toHaveBeenCalledTimes(1) // coalescing committed the earlier action

    // The refetch the first commit's success triggers.
    await act(async () => {
      await qc.refetchQueries({ queryKey: [...EXCEPTIONS_KEY] })
    })

    const rows = qc.getQueryData<ExceptionEntry[]>(EXCEPTIONS_KEY) ?? []
    expect(rows.find((e) => e.date === DATE)?.type).toBe('CUSTOM_HOURS')
  })

  it('lets server truth through once nothing is pending', async () => {
    const qc = makeClient()
    await qc.fetchQuery({ queryKey: [...EXCEPTIONS_KEY], queryFn: async () => [dayOff(DATE)] })
    renderHook(() => useDeferredException(10), { wrapper: wrap(qc) })

    await act(async () => {
      await qc.refetchQueries({ queryKey: [...EXCEPTIONS_KEY] })
    })
    expect(qc.getQueryData<ExceptionEntry[]>(EXCEPTIONS_KEY)).toEqual([dayOff(DATE)])
  })
})
