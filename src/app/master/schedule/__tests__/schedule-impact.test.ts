import { describe, it, expect } from 'vitest'
import {
  bookingsOutsideSchedule,
  bookingsOnDate,
  bookingsOutsideWindow,
  formatAffectedBooking,
  validateWeeklySchedule,
  defaultSchedule,
  type ImpactBooking,
} from '../schedule-utils'

const TZ = 'Europe/Moscow'

/** 2026-07-27 is a Monday. All instants below are written as UTC; Moscow = UTC+3. */
function booking(partial: Partial<ImpactBooking> & { startsAt: string; endsAt: string }): ImpactBooking {
  return {
    id: partial.id ?? 'b1',
    status: partial.status ?? 'CONFIRMED',
    clientName: partial.clientName,
    serviceTitle: partial.serviceTitle,
    ...partial,
  }
}

function monday(start: string, end: string): ImpactBooking {
  return booking({ id: `m-${start}`, startsAt: `2026-07-27T${start}:00Z`, endsAt: `2026-07-27T${end}:00Z` })
}

describe('bookingsOutsideSchedule — mirrors MasterScheduleCommandService.cancelBookingsOutsideNewSchedule', () => {
  it('keeps a booking fully inside one of the weekday windows', () => {
    // 07:00Z–08:00Z = 10:00–11:00 Moscow, inside Mon 09:00–18:00.
    const schedule = { ...defaultSchedule(), MONDAY: { enabled: true, startTime: '09:00', endTime: '18:00' } }
    expect(bookingsOutsideSchedule([monday('07:00', '08:00')], schedule, TZ)).toEqual([])
  })

  it('flags a booking whose weekday has no windows at all (day turned off)', () => {
    const schedule = defaultSchedule() // every day disabled
    expect(bookingsOutsideSchedule([monday('07:00', '08:00')], schedule, TZ)).toHaveLength(1)
  })

  it('flags a booking that starts before the window opens', () => {
    // 05:00Z = 08:00 Moscow, window opens 09:00.
    const schedule = { ...defaultSchedule(), MONDAY: { enabled: true, startTime: '09:00', endTime: '18:00' } }
    expect(bookingsOutsideSchedule([monday('05:00', '06:00')], schedule, TZ)).toHaveLength(1)
  })

  it('flags a booking that ends after the window closes', () => {
    // 14:00Z–16:00Z = 17:00–19:00 Moscow, window closes at 18:00.
    const schedule = { ...defaultSchedule(), MONDAY: { enabled: true, startTime: '09:00', endTime: '18:00' } }
    expect(bookingsOutsideSchedule([monday('14:00', '16:00')], schedule, TZ)).toHaveLength(1)
  })

  it('accepts a booking that fits an EXTRA window of a split day', () => {
    // 13:00Z–14:00Z = 16:00–17:00 Moscow → fits the 15:00–19:00 half.
    const schedule = {
      ...defaultSchedule(),
      MONDAY: {
        enabled: true,
        startTime: '09:00',
        endTime: '13:00',
        extraIntervals: [{ startTime: '15:00', endTime: '19:00' }],
      },
    }
    expect(bookingsOutsideSchedule([monday('13:00', '14:00')], schedule, TZ)).toEqual([])
  })

  it('flags a booking landing in the GAP of a split day', () => {
    // 11:00Z–12:00Z = 14:00–15:00 Moscow → between the two halves.
    const schedule = {
      ...defaultSchedule(),
      MONDAY: {
        enabled: true,
        startTime: '09:00',
        endTime: '13:00',
        extraIntervals: [{ startTime: '15:00', endTime: '19:00' }],
      },
    }
    expect(bookingsOutsideSchedule([monday('11:00', '12:00')], schedule, TZ)).toHaveLength(1)
  })

  it('ignores statuses the backend does not auto-cancel (only PENDING/CONFIRMED)', () => {
    const schedule = defaultSchedule()
    const ignored: ImpactBooking[] = (['CANCELLED', 'COMPLETED', 'NO_SHOW', 'CLIENT_ARRIVED'] as const).map((s, i) =>
      booking({ id: `x${i}`, status: s, startsAt: '2026-07-27T07:00:00Z', endsAt: '2026-07-27T08:00:00Z' }),
    )
    expect(bookingsOutsideSchedule(ignored, schedule, TZ)).toEqual([])
    expect(bookingsOutsideSchedule([booking({ id: 'p', status: 'PENDING', startsAt: '2026-07-27T07:00:00Z', endsAt: '2026-07-27T08:00:00Z' })], schedule, TZ)).toHaveLength(1)
  })

  it('resolves the weekday in the MASTER timezone, not the browser one', () => {
    // 2026-07-27T22:00Z is Monday in UTC but Tuesday 01:00 in Moscow.
    const b = booking({ id: 'tz', startsAt: '2026-07-27T22:00:00Z', endsAt: '2026-07-27T23:00:00Z' })
    // Tuesday 00:00–06:00 covers it; Monday windows must NOT.
    const tuesdayOpen = { ...defaultSchedule(), TUESDAY: { enabled: true, startTime: '00:00', endTime: '06:00' } }
    expect(bookingsOutsideSchedule([b], tuesdayOpen, TZ)).toEqual([])
    const mondayOpen = { ...defaultSchedule(), MONDAY: { enabled: true, startTime: '00:00', endTime: '23:59' } }
    expect(bookingsOutsideSchedule([b], mondayOpen, TZ)).toHaveLength(1)
  })
})

describe('bookingsOnDate', () => {
  it('groups by the master-timezone calendar date', () => {
    const late = booking({ id: 'late', startsAt: '2026-07-27T22:00:00Z', endsAt: '2026-07-27T23:00:00Z' })
    expect(bookingsOnDate([late], '2026-07-28', TZ)).toHaveLength(1)
    expect(bookingsOnDate([late], '2026-07-27', TZ)).toHaveLength(0)
  })

  it('counts only PENDING/CONFIRMED', () => {
    const done = booking({ id: 'd', status: 'COMPLETED', startsAt: '2026-07-27T07:00:00Z', endsAt: '2026-07-27T08:00:00Z' })
    expect(bookingsOnDate([done], '2026-07-27', TZ)).toHaveLength(0)
  })
})

describe('bookingsOutsideWindow', () => {
  const b = monday('07:00', '08:00') // 10:00–11:00 Moscow

  it('returns nothing when the booking fits the custom-hours window', () => {
    expect(bookingsOutsideWindow([b], '2026-07-27', '09:00', '18:00', TZ)).toEqual([])
  })

  it('returns the booking when it falls outside the custom-hours window', () => {
    expect(bookingsOutsideWindow([b], '2026-07-27', '12:00', '18:00', TZ)).toHaveLength(1)
  })
})

describe('formatAffectedBooking', () => {
  it('renders date, time and the client name when known', () => {
    const text = formatAffectedBooking(
      booking({ id: 'f', startsAt: '2026-07-27T07:00:00Z', endsAt: '2026-07-27T08:00:00Z', clientName: 'Анна' }),
      TZ,
    )
    expect(text).toContain('10:00')
    expect(text).toContain('Анна')
  })

  it('falls back to the service title, never inventing a name', () => {
    const text = formatAffectedBooking(
      booking({ id: 'f', startsAt: '2026-07-27T07:00:00Z', endsAt: '2026-07-27T08:00:00Z', serviceTitle: 'Маникюр' }),
      TZ,
    )
    expect(text).toContain('Маникюр')
  })
})

describe('validateWeeklySchedule — field binding (a11y)', () => {
  it('binds an inverted primary window to its day and interval index', () => {
    const schedule = { ...defaultSchedule(), MONDAY: { enabled: true, startTime: '18:00', endTime: '09:00' } }
    const v = validateWeeklySchedule(schedule)
    expect(v.valid).toBe(false)
    expect(v.field).toEqual({ dayKey: 'MONDAY', intervalIndex: 0 })
  })

  it('binds an inverted EXTRA window to that window index', () => {
    const schedule = {
      ...defaultSchedule(),
      MONDAY: {
        enabled: true,
        startTime: '09:00',
        endTime: '13:00',
        extraIntervals: [{ startTime: '19:00', endTime: '15:00' }],
      },
    }
    expect(validateWeeklySchedule(schedule).field).toEqual({ dayKey: 'MONDAY', intervalIndex: 1 })
  })

  it('binds an overlap to the later window in STORED order', () => {
    const schedule = {
      ...defaultSchedule(),
      MONDAY: {
        enabled: true,
        startTime: '09:00',
        endTime: '14:00',
        extraIntervals: [{ startTime: '13:00', endTime: '19:00' }],
      },
    }
    expect(validateWeeklySchedule(schedule).field).toEqual({ dayKey: 'MONDAY', intervalIndex: 1 })
  })

  it('has no field when the problem is "no working day at all"', () => {
    const v = validateWeeklySchedule(defaultSchedule())
    expect(v.valid).toBe(false)
    expect(v.field).toBeUndefined()
  })
})
