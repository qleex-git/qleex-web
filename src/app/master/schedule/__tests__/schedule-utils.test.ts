import { describe, it, expect } from 'vitest'
import {
  DAYS,
  BUFFER_PRESETS,
  defaultSchedule,
  todayStr,
  addDays,
  formatDate,
  formatWeekday,
  formatBlockTime,
} from '../schedule-utils'

describe('schedule-utils', () => {
  describe('constants', () => {
    it('DAYS has all 7 days starting Monday', () => {
      expect(DAYS).toHaveLength(7)
      // Wave 11a — `DAYS[0]` is `Day | undefined` under
      // `noUncheckedIndexedAccess`; toHaveLength(7) proves indices 0 and 6
      // exist.
      expect(DAYS[0]!.key).toBe('MONDAY')
      expect(DAYS[6]!.key).toBe('SUNDAY')
      expect(DAYS.map(d => d.label)).toEqual(['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'])
    })

    it('BUFFER_PRESETS has expected values', () => {
      expect(BUFFER_PRESETS).toEqual([0, 5, 10, 15, 30, 60])
    })
  })

  describe('defaultSchedule', () => {
    it('creates schedule for all 7 days, all disabled', () => {
      const s = defaultSchedule()
      expect(Object.keys(s)).toHaveLength(7)
      for (const day of DAYS) {
        // Wave 11a — `defaultSchedule()` populates every DAYS.key, so the
        // indexed access is guaranteed; `!`-assert past noUncheckedIndexedAccess.
        expect(s[day.key]!.enabled).toBe(false)
        expect(s[day.key]!.startTime).toBe('09:00')
        expect(s[day.key]!.endTime).toBe('18:00')
      }
    })
  })

  describe('todayStr', () => {
    it('returns ISO date string YYYY-MM-DD', () => {
      const t = todayStr()
      expect(t).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    })
  })

  describe('addDays', () => {
    it('adds positive days', () => {
      expect(addDays('2025-06-01', 5)).toBe('2025-06-06')
    })

    it('handles month rollover', () => {
      expect(addDays('2025-06-30', 1)).toBe('2025-07-01')
    })

    it('handles year rollover', () => {
      expect(addDays('2025-12-31', 1)).toBe('2026-01-01')
    })

    it('subtracts with negative days', () => {
      expect(addDays('2025-06-10', -3)).toBe('2025-06-07')
    })

    it('returns same day for 0', () => {
      expect(addDays('2025-06-10', 0)).toBe('2025-06-10')
    })
  })

  describe('formatDate', () => {
    it('formats date in Russian short month', () => {
      const result = formatDate('2025-06-15')
      // ru-RU may render "15 июн." or "15 июн" — check fragments
      expect(result).toContain('15')
      expect(result.toLowerCase()).toMatch(/июн/)
    })
  })

  describe('formatWeekday', () => {
    it('returns Russian short weekday', () => {
      const result = formatWeekday('2025-06-16') // Monday
      expect(result.toLowerCase()).toMatch(/пн/)
    })
  })

  describe('formatBlockTime', () => {
    it('formats ISO timestamp to HH:MM', () => {
      const result = formatBlockTime('2025-06-15T14:30:00Z')
      expect(result).toMatch(/^\d{2}:\d{2}$/)
    })
  })
})
