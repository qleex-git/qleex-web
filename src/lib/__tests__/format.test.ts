import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { formatKopecks, shortId, formatAgeHours, isValidUUID, formatNextSlot, pluralizeDays, formatLastActive, applyChatTemplate, formatResponseBucket } from '../format'
import { isTerminalProviderStatus } from '../payoutMeta'

describe('applyChatTemplate', () => {
  const vars = { 'имя': 'Анна', 'услуга': 'Маникюр', 'дата': '1 июн', 'время': '10:00' }
  it('substitutes known placeholders', () => {
    expect(applyChatTemplate('Готова вас принять, {имя}!', vars)).toBe('Готова вас принять, Анна!')
    expect(applyChatTemplate('Подтверждаю: {услуга}, {дата} в {время}', vars)).toBe('Подтверждаю: Маникюр, 1 июн в 10:00')
  })
  it('strips unresolved tokens and never sends raw braces', () => {
    expect(applyChatTemplate('Готова вас принять, {имя}!', {})).toBe('Готова вас принять!')
    expect(applyChatTemplate('Буду ждать вас {дата} 🙌', {})).toBe('Буду ждать вас 🙌')
  })
})

describe('formatResponseBucket', () => {
  it('buckets minutes', () => {
    expect(formatResponseBucket(20)).toBe('в течение часа')
    expect(formatResponseBucket(120)).toBe('за пару часов')
    expect(formatResponseBucket(600)).toBe('в течение дня')
  })
})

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

describe('formatLastActive', () => {
  // Boundaries that matter to the master "online dot": <5 → Онлайн,
  // <60 → minutes, <24h → hours, else hidden. Caller-side rendering
  // depends on `null` to suppress the indicator entirely past 24h.
  const NOW = new Date('2026-05-11T12:00:00Z').getTime()
  let originalNow: typeof Date.now

  beforeAll(() => { originalNow = Date.now; Date.now = () => NOW })
  afterAll(() => { Date.now = originalNow })

  it('<5 min → "Онлайн"', () => {
    expect(formatLastActive(new Date(NOW - 2 * 60_000).toISOString())).toBe('Онлайн')
  })
  it('exactly 5 min → minutes formatter', () => {
    expect(formatLastActive(new Date(NOW - 5 * 60_000).toISOString())).toBe('Был(а) 5 мин назад')
  })
  it('30 min → "Был(а) 30 мин назад"', () => {
    expect(formatLastActive(new Date(NOW - 30 * 60_000).toISOString())).toBe('Был(а) 30 мин назад')
  })
  it('exactly 60 min → switches to hour formatter', () => {
    expect(formatLastActive(new Date(NOW - 60 * 60_000).toISOString())).toBe('Был(а) 1 ч назад')
  })
  it('3 hours → "Был(а) 3 ч назад"', () => {
    expect(formatLastActive(new Date(NOW - 3 * 60 * 60_000).toISOString())).toBe('Был(а) 3 ч назад')
  })
  it('exactly 24 hours → null (drop indicator)', () => {
    expect(formatLastActive(new Date(NOW - 24 * 60 * 60_000).toISOString())).toBeNull()
  })
  it('older than 24h → null', () => {
    expect(formatLastActive(new Date(NOW - 3 * 24 * 60 * 60_000).toISOString())).toBeNull()
  })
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
