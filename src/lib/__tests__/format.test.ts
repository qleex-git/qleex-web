import { describe, it, expect } from 'vitest'
import { formatKopecks, shortId, formatAgeHours, isValidUUID, formatNextSlot, pluralizeDays } from '../format'
import { isTerminalProviderStatus } from '../payoutMeta'

describe('formatKopecks', () => {
  it('even amount omits decimals', () => {
    expect(formatKopecks(10000)).toBe('100 ₽')
  })

  it('fractional amount shows comma separator', () => {
    expect(formatKopecks(10050)).toBe('100,50 ₽')
  })

  it('zero', () => {
    expect(formatKopecks(0)).toBe('0 ₽')
  })
})

describe('shortId', () => {
  it('truncates long string', () => {
    expect(shortId('abcdef12-3456-7890-abcd-ef1234567890')).toBe('abcdef12…')
  })

  it('returns short string as-is', () => {
    expect(shortId('abc')).toBe('abc')
  })

  it('handles empty string', () => {
    expect(shortId('')).toBe('')
  })
})

describe('formatAgeHours', () => {
  it('mixed hours and minutes', () => {
    expect(formatAgeHours(3.5)).toBe('3 ч 30 мин')
  })

  it('days', () => {
    expect(formatAgeHours(48)).toBe('2 д')
  })

  it('zero returns <1 ч', () => {
    expect(formatAgeHours(0)).toBe('<1 ч')
  })

  it('minutes only', () => {
    expect(formatAgeHours(0.5)).toBe('30 мин')
  })

  it('whole hours', () => {
    expect(formatAgeHours(5)).toBe('5 ч')
  })
})

describe('isValidUUID', () => {
  it('valid UUID returns true', () => {
    expect(isValidUUID('a1b2c3d4-e5f6-7890-abcd-ef1234567890')).toBe(true)
  })

  it('invalid string returns false', () => {
    expect(isValidUUID('not-a-uuid')).toBe(false)
  })

  it('partial UUID returns false', () => {
    expect(isValidUUID('a1b2c3d4-e5f6')).toBe(false)
  })
})

describe('formatNextSlot', () => {
  it('same day shows Сегодня', () => {
    // Use a time slot for today
    const now = new Date()
    const slot = new Date(now)
    slot.setHours(14, 0, 0, 0)
    // Only test if it's before 14:00 in local time (otherwise slot is "past")
    if (now.getHours() < 14) {
      const result = formatNextSlot(slot.toISOString())
      expect(result).toContain('Сегодня')
      expect(result).toContain('14:00')
    }
  })

  it('next day shows Завтра', () => {
    const tomorrow = new Date()
    tomorrow.setDate(tomorrow.getDate() + 1)
    tomorrow.setHours(10, 0, 0, 0)
    const result = formatNextSlot(tomorrow.toISOString())
    expect(result).toContain('Завтра')
    expect(result).toContain('10:00')
  })

  it('future date shows weekday and date', () => {
    const future = new Date()
    future.setDate(future.getDate() + 5)
    future.setHours(9, 0, 0, 0)
    const result = formatNextSlot(future.toISOString())
    expect(result).not.toContain('Сегодня')
    expect(result).not.toContain('Завтра')
    expect(result).toContain('в 09:00')
  })

  it('respects timezone param', () => {
    // Midnight UTC = 03:00 in Europe/Moscow
    const result = formatNextSlot('2099-06-15T00:00:00Z', 'Europe/Moscow')
    expect(result).toContain('03:00')
  })
})

describe('pluralizeDays', () => {
  // Russian noun-agreement is the gotcha you forget about until QA finds it.
  it('1 → "день"', () => expect(pluralizeDays(1)).toBe('день'))
  it('2 → "дня"', () => expect(pluralizeDays(2)).toBe('дня'))
  it('4 → "дня"', () => expect(pluralizeDays(4)).toBe('дня'))
  it('5 → "дней"', () => expect(pluralizeDays(5)).toBe('дней'))
  it('11 (special) → "дней"', () => expect(pluralizeDays(11)).toBe('дней'))
  it('14 (special) → "дней"', () => expect(pluralizeDays(14)).toBe('дней'))
  it('15 → "дней"', () => expect(pluralizeDays(15)).toBe('дней'))
  it('21 → "день"', () => expect(pluralizeDays(21)).toBe('день'))
  it('22 → "дня"', () => expect(pluralizeDays(22)).toBe('дня'))
  it('25 → "дней"', () => expect(pluralizeDays(25)).toBe('дней'))
  it('111 (mod100=11 ⇒ special) → "дней"', () => expect(pluralizeDays(111)).toBe('дней'))
  it('121 (mod100=21 ⇒ singular) → "день"', () => expect(pluralizeDays(121)).toBe('день'))
})

describe('isTerminalProviderStatus', () => {
  it('succeeded → true', () => {
    expect(isTerminalProviderStatus('succeeded')).toBe(true)
  })

  it('Succeeded (case-insensitive) → true', () => {
    expect(isTerminalProviderStatus('Succeeded')).toBe(true)
  })

  it('pending → false', () => {
    expect(isTerminalProviderStatus('pending')).toBe(false)
  })

  it('null → true', () => {
    expect(isTerminalProviderStatus(null)).toBe(true)
  })

  it('undefined → true', () => {
    expect(isTerminalProviderStatus(undefined)).toBe(true)
  })
})
