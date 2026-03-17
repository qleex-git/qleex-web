import { describe, it, expect } from 'vitest'
import { formatKopecks, shortId, formatAgeHours, isValidUUID } from '../format'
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
