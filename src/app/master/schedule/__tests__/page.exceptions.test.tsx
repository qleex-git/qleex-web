import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor, act, fireEvent } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/lib/api', () => ({
  mastersApi: {
    getMyProfile: vi.fn(),
    getScheduleExceptions: vi.fn(),
    addScheduleException: vi.fn(),
    deleteScheduleException: vi.fn(),
  },
  bookingsApi: { calendarList: vi.fn() },
}))

import SchedulePage from '../page'
import { mastersApi, bookingsApi } from '@/lib/api'

const TZ = 'Europe/Moscow'

/** A date 3 days out — always writable (never in the past), one page away at most. */
function targetDate(): string {
  const d = new Date(Date.now() + 3 * 86_400_000)
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d)
}

const profileData = {
  id: 'm1', userId: 'u1', displayName: 'Анна', city: 'Москва', services: [], schedule: [],
  portfolio: [], isActive: true, reviewCount: 0, timezone: TZ, maxAdvanceDays: 90,
  createdAt: '2025-01-01T00:00:00Z',
}

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

async function openDateEditor(dateStr: string) {
  await act(async () => { render(<SchedulePage />, { wrapper }) })
  await waitFor(() => expect(screen.getByLabelText('Включить Пн')).toBeInTheDocument())
  // Фаза 4 — the calendar pages by month, so a date three days out lands on the
  // NEXT page whenever «сегодня» is near the end of a month. Page forward once if
  // so; every cell is addressable by its ISO date, which no longer relies on the
  // rendered label being unique.
  if (!screen.queryByTestId(`exc-day-${dateStr}`)) {
    await act(async () => { fireEvent.click(screen.getByTestId('exception-month-next')) })
  }
  await act(async () => { fireEvent.click(screen.getByTestId(`exc-day-${dateStr}`)) })
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(mastersApi.getMyProfile).mockResolvedValue({ data: { success: true, data: profileData } } as never)
  vi.mocked(mastersApi.getScheduleExceptions).mockResolvedValue({ data: { success: true, data: [] } } as never)
  vi.mocked(mastersApi.addScheduleException).mockResolvedValue({ data: { success: true, data: { id: 'e1' } } } as never)
  vi.mocked(bookingsApi.calendarList).mockResolvedValue({ data: { success: true, data: [] } } as never)
})
afterEach(() => { vi.useRealTimers() })

describe('Schedule exceptions — no longer a silent, instant overwrite', () => {
  // 15s ceiling, not the 5s default: this case renders the whole schedule page,
  // settles four queries and then drives fake timers — under a fully parallel
  // suite run that exceeded 5s on the machine, while passing in isolation.
  it('applies to an EMPTY date immediately, but defers the write behind an undo window', { timeout: 15_000 }, async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const date = targetDate()
    await openDateEditor(date)

    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Выходной' })) })
    // No confirmation for a date with nothing on it…
    expect(screen.queryByTestId('exception-confirm-dialog')).not.toBeInTheDocument()
    // …and the write has NOT gone out yet — the undo window owns it.
    expect(mastersApi.addScheduleException).not.toHaveBeenCalled()

    await act(async () => { vi.advanceTimersByTime(5000) })
    await waitFor(() =>
      expect(mastersApi.addScheduleException).toHaveBeenCalledWith(
        expect.objectContaining({ date, type: 'DAY_OFF' }),
      ),
    )
  })

  // Фаза 4 / п.1 — month paging landed next to the deferred-undo window, and the
  // dangerous interaction is «уйти на другой месяц с висящей неподтверждённой
  // отменой». It must not fire the write early, must not drop it, and must not
  // lose the optimistic row: the pending queue is keyed by date and its optimistic
  // entry sits in the exceptions CACHE, neither of which is scoped to a month, so
  // paging is a pure re-render. This test is what stops that from regressing.
  it('leaves a pending undo intact when the master pages to another month', { timeout: 15_000 }, async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const date = targetDate()
    await openDateEditor(date)

    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Выходной' })) })
    expect(mastersApi.addScheduleException).not.toHaveBeenCalled()

    // Page away and back mid-window.
    await act(async () => { fireEvent.click(screen.getByTestId('exception-month-next')) })
    expect(mastersApi.addScheduleException).not.toHaveBeenCalled()
    await act(async () => { fireEvent.click(screen.getByTestId('exception-month-prev')) })

    // The optimistic day-off is still shown on its own date…
    expect(screen.getByTestId(`exc-day-${date}`).className).toMatch(/line-through/)

    // …and the deferred write still lands when the window elapses.
    await act(async () => { vi.advanceTimersByTime(5000) })
    await waitFor(() =>
      expect(mastersApi.addScheduleException).toHaveBeenCalledWith(
        expect.objectContaining({ date, type: 'DAY_OFF' }),
      ),
    )
  })

  // Regression — clearing a date whose exception is STILL only an optimistic
  // `pending-<date>` row (the day-off has not left the undo window) used to read
  // that placeholder id and fire DELETE /schedule-exceptions/pending-… → 404.
  // Since the rollback fix that 404 surfaces as a rollback + error toast on an
  // action that is actually valid. Clearing a not-yet-committed exception is a
  // cancellation of the queued action, not a server DELETE.
  it('clearing a still-pending day-off cancels the queued action — never DELETEs a pending id', { timeout: 15_000 }, async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const date = targetDate()
    await openDateEditor(date)

    // Mark day-off: deferred behind the 5s undo window, nothing sent yet.
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Выходной' })) })
    expect(mastersApi.addScheduleException).not.toHaveBeenCalled()

    // Reopen the date (the "Выходной" tap closed the editor) and clear it while
    // its only representation is the optimistic `pending-<date>` row.
    await act(async () => { fireEvent.click(screen.getByTestId(`exc-day-${date}`)) })
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Рабочий день' })) })

    // Elapse every deferred window.
    await act(async () => { vi.advanceTimersByTime(5000) })

    // The pending placeholder id must never reach the DELETE endpoint (the 404).
    const deleteCalls = vi.mocked(mastersApi.deleteScheduleException).mock.calls
    expect(deleteCalls.some(([id]) => String(id).startsWith('pending-'))).toBe(false)
    // And since the day-off was cancelled before it ever committed, no upsert
    // should have gone out either — the net effect is «ничего не произошло».
    expect(mastersApi.addScheduleException).not.toHaveBeenCalled()
  })

  it('asks first — with the count — when the date already has bookings', async () => {
    const date = targetDate()
    vi.mocked(bookingsApi.calendarList).mockResolvedValue({
      data: {
        success: true,
        data: [
          { id: 'b1', status: 'CONFIRMED', startsAt: `${date}T09:00:00+03:00`, endsAt: `${date}T10:00:00+03:00`, client: { name: 'Оля' }, serviceTitle: 'Маникюр' },
          { id: 'b2', status: 'PENDING', startsAt: `${date}T12:00:00+03:00`, endsAt: `${date}T13:00:00+03:00`, serviceTitle: 'Педикюр' },
        ],
      },
    } as never)

    await openDateEditor(date)
    await waitFor(() => expect(bookingsApi.calendarList).toHaveBeenCalled())
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Выходной' })) })

    const dialog = await screen.findByTestId('exception-confirm-dialog')
    expect(dialog).toHaveTextContent('есть записи: 2')
    // Honest about what the server actually does: upsertScheduleException
    // cancels NOTHING — the existing bookings stay.
    expect(dialog).toHaveTextContent(/останутся/)
    expect(mastersApi.addScheduleException).not.toHaveBeenCalled()
  })
})
