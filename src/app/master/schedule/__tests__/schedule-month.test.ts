import { describe, it, expect } from 'vitest'

import {
  MAX_SCHEDULE_EXCEPTIONS,
  WEEKDAY_HEADERS,
  monthOf,
  addMonths,
  monthDays,
  formatMonthLabel,
  leadingBlanks,
} from '../schedule-utils'

/**
 * Фаза 4 — the exception calendar used to be a hard-coded rolling 30-day window,
 * so a one-off day off 40 days out could not be set AT ALL. Month paging replaces
 * it; these are the date-math primitives it stands on.
 *
 * The boundaries they must respect come from the server
 * (`MasterScheduleCommandService.upsertScheduleException`):
 *   • `date < today` → 409 «Нельзя создать исключение на прошедшую дату»
 *   • ≥365 stored rows and the date is new → 409 «Максимум 365 исключений»
 *   • there is NO forward horizon — any future date is accepted.
 * So the UI must block the past and the 365th row, and must NOT invent a
 * forward cap the server does not have.
 */
describe('month paging primitives', () => {
  it('pins the server-side exception cap', () => {
    expect(MAX_SCHEDULE_EXCEPTIONS).toBe(365)
  })

  it('labels the seven columns Monday-first', () => {
    expect(WEEKDAY_HEADERS).toEqual(['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'])
  })

  it('derives the month key of a date', () => {
    expect(monthOf('2026-07-21')).toBe('2026-07')
    expect(monthOf('2026-01-01')).toBe('2026-01')
  })

  it('steps months across a year boundary in both directions', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01')
    expect(addMonths('2026-01', -1)).toBe('2025-12')
    expect(addMonths('2026-07', 6)).toBe('2027-01')
  })

  it('enumerates every day of the month, including a leap February', () => {
    expect(monthDays('2026-02')).toHaveLength(28)
    expect(monthDays('2028-02')).toHaveLength(29)
    const july = monthDays('2026-07')
    expect(july).toHaveLength(31)
    expect(july[0]).toBe('2026-07-01')
    expect(july[30]).toBe('2026-07-31')
  })

  it('formats the month header in Russian with the year', () => {
    expect(formatMonthLabel('2026-07')).toMatch(/июль/i)
    expect(formatMonthLabel('2026-07')).toMatch(/2026/)
  })

  it('counts the Monday-first offset so a day number sits under its weekday', () => {
    // 2026-07-01 is a Wednesday → two blanks (Пн, Вт) precede it.
    expect(leadingBlanks('2026-07-01')).toBe(2)
    // 2026-06-01 is a Monday → no blanks.
    expect(leadingBlanks('2026-06-01')).toBe(0)
    // 2026-11-01 is a Sunday → six blanks.
    expect(leadingBlanks('2026-11-01')).toBe(6)
  })
})
