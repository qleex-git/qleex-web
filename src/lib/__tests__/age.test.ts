import { describe, expect, it } from 'vitest'
import { computeAge, isAdult } from '../age'

// All test dates use UTC-noon to avoid edge-case timezone shifts (Vladivostok
// vs Moscow vs UTC) that would otherwise make a "born on this exact day"
// test flap. Server is authoritative anyway; these helpers only gate UX.
const T = (iso: string) => new Date(`${iso}T12:00:00Z`)

describe('age — computeAge', () => {
  it('returns null for null / undefined / empty / whitespace', () => {
    expect(computeAge(null, T('2026-05-24'))).toBeNull()
    expect(computeAge(undefined, T('2026-05-24'))).toBeNull()
    expect(computeAge('', T('2026-05-24'))).toBeNull()
    expect(computeAge('   ', T('2026-05-24'))).toBeNull()
  })

  it('returns null for invalid ISO strings', () => {
    expect(computeAge('not-a-date', T('2026-05-24'))).toBeNull()
    expect(computeAge('2026-13-99', T('2026-05-24'))).toBeNull()
  })

  it('returns null for birth dates in the future', () => {
    expect(computeAge('2030-01-01', T('2026-05-24'))).toBeNull()
  })

  it('returns whole completed years between birth date and today', () => {
    expect(computeAge('2000-05-24', T('2026-05-24'))).toBe(26)
    expect(computeAge('1990-01-01', T('2026-05-24'))).toBe(36)
  })

  it('returns 0 for a birth date today (newborn)', () => {
    expect(computeAge('2026-05-24', T('2026-05-24'))).toBe(0)
  })

  it('handles birthdays not yet reached this year correctly', () => {
    // Born Dec 31 2007 — on Dec 30 2025 user is still 17, on Dec 31 turns 18
    expect(computeAge('2007-12-31', T('2025-12-30'))).toBe(17)
    expect(computeAge('2007-12-31', T('2025-12-31'))).toBe(18)
  })

  it('leap-year DOB Feb 29 — turns 18 on Mar 1 of non-leap year', () => {
    // Born 2008-02-29 (leap year). 18th birthday "would be" 2026-02-29 which
    // does not exist. date-fns `differenceInYears` keeps the comparison
    // strict (anniversary day must be reached), so user is still 17 on
    // Feb 28 2026 and turns 18 on Mar 1. This aligns with ГК ст.192 ч.1:
    // when the deadline date is absent in the target month, it shifts to
    // the following day.
    expect(computeAge('2008-02-29', T('2026-02-27'))).toBe(17)
    expect(computeAge('2008-02-29', T('2026-02-28'))).toBe(17)
    expect(computeAge('2008-02-29', T('2026-03-01'))).toBe(18)
  })
})

describe('age — isAdult', () => {
  it('false for null / undefined / future / under 18', () => {
    expect(isAdult(null, T('2026-05-24'))).toBe(false)
    expect(isAdult(undefined, T('2026-05-24'))).toBe(false)
    expect(isAdult('2030-01-01', T('2026-05-24'))).toBe(false)
    expect(isAdult('2010-05-24', T('2026-05-24'))).toBe(false) // 16y
  })

  it('exactly 18 years old on the day of birthday → true', () => {
    expect(isAdult('2008-05-24', T('2026-05-24'))).toBe(true)
  })

  it('17y 11mo 30d → false', () => {
    // Born 2008-05-25, today 2026-05-24 → 17y 11mo 30d
    expect(isAdult('2008-05-25', T('2026-05-24'))).toBe(false)
  })

  it('17y 11mo 29d → false (off-by-one guard)', () => {
    // Born 2008-05-26, today 2026-05-24 → 17y 11mo 29d
    expect(isAdult('2008-05-26', T('2026-05-24'))).toBe(false)
  })

  it('19+ always true', () => {
    expect(isAdult('2000-01-01', T('2026-05-24'))).toBe(true)
    expect(isAdult('1950-06-15', T('2026-05-24'))).toBe(true)
  })
})
