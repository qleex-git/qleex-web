import { describe, it, expect } from 'vitest'
import {
  defaultSchedule,
  dayIntervals,
  canAddInterval,
  addDayInterval,
  removeDayInterval,
  setDayIntervalTime,
  scheduleToSlots,
  summarizeSlots,
  groupScheduleHours,
  validateWeeklySchedule,
  type Schedule,
} from '../schedule-utils'

function mon(startTime = '09:00', endTime = '18:00', extraIntervals?: { startTime: string; endTime: string }[]): Schedule {
  const s = defaultSchedule()
  s.MONDAY = { enabled: true, startTime, endTime, ...(extraIntervals ? { extraIntervals } : {}) }
  return s
}

describe('split-day intervals', () => {
  describe('dayIntervals', () => {
    it('returns the single primary window when there are no extras', () => {
      expect(dayIntervals({ enabled: true, startTime: '09:00', endTime: '18:00' })).toEqual([
        { startTime: '09:00', endTime: '18:00' },
      ])
    })

    it('returns primary + extras, primary first', () => {
      const day = { enabled: true, startTime: '09:00', endTime: '13:00', extraIntervals: [{ startTime: '15:00', endTime: '19:00' }] }
      expect(dayIntervals(day)).toEqual([
        { startTime: '09:00', endTime: '13:00' },
        { startTime: '15:00', endTime: '19:00' },
      ])
    })
  })

  describe('addDayInterval', () => {
    it('appends a window that starts after the last one ends (no overlap)', () => {
      const next = addDayInterval(mon('09:00', '13:00'), 'MONDAY')
      const list = dayIntervals(next.MONDAY!)
      expect(list).toHaveLength(2)
      expect(list[1]!.startTime).toBe('14:00')
      expect(list[1]!.endTime).toBe('15:00')
      expect(validateWeeklySchedule(next).valid).toBe(true)
    })

    it('is a no-op when there is no room left in the day', () => {
      const full = mon('09:00', '23:30')
      expect(canAddInterval(full.MONDAY!)).toBe(false)
      expect(addDayInterval(full, 'MONDAY')).toBe(full)
    })

    // Regression: a day ending at 22:00 left exactly gap+length = 120 minutes,
    // which the old `<=` admitted — and the appended window then ended at minute
    // 1440, formatted as the non-existent "24:00". validateWeeklySchedule passes
    // it (pure minute arithmetic), so the master was told the schedule was valid
    // and the full-replace PUT then died on LocalTime parsing.
    it('refuses the boundary case where the new window would end at midnight (22:00)', () => {
      const s = mon('09:00', '22:00')
      expect(canAddInterval(s.MONDAY!)).toBe(false)
      expect(addDayInterval(s, 'MONDAY')).toBe(s)
    })

    it('still allows the last window that genuinely fits (21:59 → 22:59–23:59)', () => {
      const next = addDayInterval(mon('09:00', '21:59'), 'MONDAY')
      expect(dayIntervals(next.MONDAY!)[1]).toEqual({ startTime: '22:59', endTime: '23:59' })
      expect(validateWeeklySchedule(next).valid).toBe(true)
    })

    it('never produces a time outside 00:00–23:59, for any end-of-day', () => {
      const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/
      for (let m = 1; m < 24 * 60; m++) {
        const end = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
        const base = mon('00:00', end)
        const next = addDayInterval(base, 'MONDAY')
        if (next === base) continue // refused — nothing to check
        for (const iv of dayIntervals(next.MONDAY!)) {
          expect(iv.startTime).toMatch(HHMM)
          expect(iv.endTime).toMatch(HHMM)
        }
        expect(validateWeeklySchedule(next).valid).toBe(true)
      }
    })

    it('never mutates the input schedule', () => {
      const base = mon('09:00', '13:00')
      const snapshot = JSON.stringify(base)
      addDayInterval(base, 'MONDAY')
      expect(JSON.stringify(base)).toBe(snapshot)
    })
  })

  describe('removeDayInterval', () => {
    it('removes an extra window by index', () => {
      const s = mon('09:00', '13:00', [{ startTime: '15:00', endTime: '19:00' }])
      expect(dayIntervals(removeDayInterval(s, 'MONDAY', 1).MONDAY!)).toEqual([{ startTime: '09:00', endTime: '13:00' }])
    })

    it('promotes the next window to primary when the first one is removed', () => {
      const s = mon('09:00', '13:00', [{ startTime: '15:00', endTime: '19:00' }])
      expect(dayIntervals(removeDayInterval(s, 'MONDAY', 0).MONDAY!)).toEqual([{ startTime: '15:00', endTime: '19:00' }])
    })

    it('refuses to remove the only window (use the day toggle instead)', () => {
      const s = mon()
      expect(removeDayInterval(s, 'MONDAY', 0)).toBe(s)
    })
  })

  describe('setDayIntervalTime', () => {
    it('edits the primary window at index 0', () => {
      const next = setDayIntervalTime(mon(), 'MONDAY', 0, 'startTime', '10:00')
      expect(next.MONDAY!.startTime).toBe('10:00')
    })

    it('edits an extra window at index >= 1', () => {
      const s = mon('09:00', '13:00', [{ startTime: '15:00', endTime: '19:00' }])
      const next = setDayIntervalTime(s, 'MONDAY', 1, 'endTime', '20:00')
      expect(dayIntervals(next.MONDAY!)[1]).toEqual({ startTime: '15:00', endTime: '20:00' })
      // untouched primary
      expect(next.MONDAY!.startTime).toBe('09:00')
    })
  })

  describe('validateWeeklySchedule with multiple windows', () => {
    it('accepts two non-overlapping windows on one day', () => {
      expect(validateWeeklySchedule(mon('09:00', '13:00', [{ startTime: '14:00', endTime: '19:00' }])).valid).toBe(true)
    })

    it('rejects overlapping windows on the same day', () => {
      const v = validateWeeklySchedule(mon('09:00', '15:00', [{ startTime: '14:00', endTime: '19:00' }]))
      expect(v.valid).toBe(false)
      expect(v.error).toMatch(/пересека/i)
    })

    it('rejects touching-but-inverted extra window (end <= start)', () => {
      const v = validateWeeklySchedule(mon('09:00', '13:00', [{ startTime: '19:00', endTime: '15:00' }]))
      expect(v.valid).toBe(false)
      expect(v.error).toMatch(/позже начала/i)
    })

    it('ignores windows on disabled days', () => {
      const s = mon('09:00', '13:00')
      s.TUESDAY = { enabled: false, startTime: '18:00', endTime: '09:00' }
      expect(validateWeeklySchedule(s).valid).toBe(true)
    })
  })

  describe('scheduleToSlots', () => {
    it('emits one slot per window, sorted by start time, enabled days only', () => {
      const s = mon('14:00', '19:00', [{ startTime: '09:00', endTime: '13:00' }])
      expect(scheduleToSlots(s)).toEqual([
        { dayOfWeek: 'MONDAY', startTime: '09:00', endTime: '13:00' },
        { dayOfWeek: 'MONDAY', startTime: '14:00', endTime: '19:00' },
      ])
    })

    it('returns [] when nothing is enabled', () => {
      expect(scheduleToSlots(defaultSchedule())).toEqual([])
    })
  })

  describe('groupScheduleHours', () => {
    it('joins every window of a weekday into one label, sorted, seconds trimmed', () => {
      const map = groupScheduleHours([
        { dayOfWeek: 'MONDAY', startTime: '15:00:00', endTime: '19:00:00' },
        { dayOfWeek: 'MONDAY', startTime: '09:00:00', endTime: '13:00:00' },
        { dayOfWeek: 'FRIDAY', startTime: '10:00', endTime: '20:00' },
      ])
      expect(map.get('MONDAY')).toBe('09:00 – 13:00, 15:00 – 19:00')
      expect(map.get('FRIDAY')).toBe('10:00 – 20:00')
      expect(map.has('SUNDAY')).toBe(false)
    })

    it('keeps weekday order (Mon…Sun), not server order', () => {
      const map = groupScheduleHours([
        { dayOfWeek: 'SUNDAY', startTime: '10:00', endTime: '14:00' },
        { dayOfWeek: 'MONDAY', startTime: '10:00', endTime: '14:00' },
      ])
      expect([...map.keys()]).toEqual(['MONDAY', 'SUNDAY'])
    })

    it('returns an empty map for no slots', () => {
      expect(groupScheduleHours([]).size).toBe(0)
    })
  })

  describe('summarizeSlots', () => {
    it('compresses a consecutive run of identical days into a range', () => {
      const slots = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'].map((d) => ({
        dayOfWeek: d, startTime: '10:00', endTime: '20:00',
      }))
      expect(summarizeSlots(slots)).toEqual(['Пн–Пт · 10:00–20:00'])
    })

    it('keeps a single day as a single label', () => {
      expect(summarizeSlots([{ dayOfWeek: 'SATURDAY', startTime: '11:00', endTime: '16:00' }]))
        .toEqual(['Сб · 11:00–16:00'])
    })

    it('lists several windows of one day together', () => {
      expect(summarizeSlots([
        { dayOfWeek: 'MONDAY', startTime: '15:00', endTime: '19:00' },
        { dayOfWeek: 'MONDAY', startTime: '09:00', endTime: '13:00' },
      ])).toEqual(['Пн · 09:00–13:00, 15:00–19:00'])
    })

    it('breaks the run when hours differ', () => {
      expect(summarizeSlots([
        { dayOfWeek: 'MONDAY', startTime: '10:00', endTime: '20:00' },
        { dayOfWeek: 'TUESDAY', startTime: '10:00', endTime: '20:00' },
        { dayOfWeek: 'WEDNESDAY', startTime: '12:00', endTime: '18:00' },
      ])).toEqual(['Пн–Вт · 10:00–20:00', 'Ср · 12:00–18:00'])
    })

    it('returns [] for no slots', () => {
      expect(summarizeSlots([])).toEqual([])
    })
  })
})
