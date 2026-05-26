import { describe, it, expect, vi, afterEach } from 'vitest'
import { phoneChangeInlineHint, formatRelativeFuture } from '../phone-change-error'
import { ApiError } from '../api-error'

afterEach(() => {
  vi.useRealTimers()
})

describe('phoneChangeInlineHint', () => {
  it('returns banner-nudge for PHONE_CHANGE_PENDING', () => {
    const err = new ApiError({ errorCode: 'PHONE_CHANGE_PENDING', message: 'irrelevant' })
    expect(phoneChangeInlineHint(err)).toBe('У вас уже идёт смена номера — см. баннер выше')
  })

  it('returns relative-time hint for PHONE_CHANGE_COOLDOWN with unlockAt details', () => {
    vi.setSystemTime(new Date('2026-05-27T12:00:00Z'))
    const err = new ApiError({
      errorCode: 'PHONE_CHANGE_COOLDOWN',
      details: { unlockAt: '2026-05-29T12:00:00Z' }, // +2 дня
    })
    expect(phoneChangeInlineHint(err)).toBe('Можно повторить через 2 дня')
  })

  it('falls back to generic copy for PHONE_CHANGE_COOLDOWN without details', () => {
    const err = new ApiError({ errorCode: 'PHONE_CHANGE_COOLDOWN' })
    expect(phoneChangeInlineHint(err)).toBe('Слишком частая смена — попробуйте позже')
  })

  it('returns null for unrelated error codes', () => {
    const err = new ApiError({ errorCode: 'PHONE_ALREADY_TAKEN' })
    expect(phoneChangeInlineHint(err)).toBeNull()
  })

  it('returns null for non-API errors', () => {
    expect(phoneChangeInlineHint(new Error('network'))).toBeNull()
    expect(phoneChangeInlineHint(null)).toBeNull()
    expect(phoneChangeInlineHint(undefined)).toBeNull()
  })
})

describe('formatRelativeFuture', () => {
  it('formats days correctly with RU pluralisation', () => {
    vi.setSystemTime(new Date('2026-05-27T12:00:00Z'))
    expect(formatRelativeFuture('2026-05-28T13:00:00Z')).toBe('через 1 день')
    expect(formatRelativeFuture('2026-05-29T13:00:00Z')).toBe('через 2 дня')
    expect(formatRelativeFuture('2026-06-01T13:00:00Z')).toBe('через 5 дней')
  })

  it('formats hours correctly with RU pluralisation', () => {
    vi.setSystemTime(new Date('2026-05-27T12:00:00Z'))
    expect(formatRelativeFuture('2026-05-27T13:30:00Z')).toBe('через 1 час')
    expect(formatRelativeFuture('2026-05-27T15:00:00Z')).toBe('через 3 часа')
    expect(formatRelativeFuture('2026-05-27T23:00:00Z')).toBe('через 11 часов')
  })

  it('formats minutes correctly with RU pluralisation', () => {
    vi.setSystemTime(new Date('2026-05-27T12:00:00Z'))
    expect(formatRelativeFuture('2026-05-27T12:01:30Z')).toBe('через 1 минуту')
    expect(formatRelativeFuture('2026-05-27T12:03:00Z')).toBe('через 3 минуты')
    expect(formatRelativeFuture('2026-05-27T12:30:00Z')).toBe('через 30 минут')
  })

  it('RU pluralisation edge cases (mod100 11-14 guard against mod10 1/2-4 rules)', () => {
    vi.setSystemTime(new Date('2026-05-27T00:00:00Z'))
    // 11 → "many" form (NOT "one", despite mod10 == 1)
    expect(formatRelativeFuture('2026-05-27T11:00:00Z')).toBe('через 11 часов')
    // 21 → "one" form (mod10 == 1, mod100 != 11-14)
    expect(formatRelativeFuture('2026-05-27T21:00:00Z')).toBe('через 21 час')
    // 12 → "many" form (NOT "few", despite mod10 == 2)
    expect(formatRelativeFuture('2026-05-27T12:00:00Z')).toBe('через 12 часов')
    // 22 → "few" form
    // 22 hours from now exceeds 24h test boundary — switch to minutes for this case
    vi.setSystemTime(new Date('2026-05-27T12:00:00Z'))
    expect(formatRelativeFuture('2026-05-27T12:22:00Z')).toBe('через 22 минуты')
    // 25 → "many" form (mod10 == 5)
    expect(formatRelativeFuture('2026-05-27T12:25:00Z')).toBe('через 25 минут')
    // 100/101/111 days — far-future dates exercise the same mod100 guard
    // on days. 100 → "many"; 101 → "one"; 111 → "many".
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'))
    // Diff is computed at minute-floor; pad 1ms so floor doesn't collapse.
    expect(formatRelativeFuture('2026-04-11T00:00:01Z')).toBe('через 100 дней')
    expect(formatRelativeFuture('2026-04-12T00:00:01Z')).toBe('через 101 день')
    expect(formatRelativeFuture('2026-04-22T00:00:01Z')).toBe('через 111 дней')
  })

  it('returns null for past instants', () => {
    vi.setSystemTime(new Date('2026-05-27T12:00:00Z'))
    expect(formatRelativeFuture('2026-05-27T11:00:00Z')).toBeNull()
  })

  it('returns null for malformed input', () => {
    expect(formatRelativeFuture('not-a-date')).toBeNull()
  })
})
