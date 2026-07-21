import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import {
  captureReferralCode,
  readPendingReferralCode,
  clearPendingReferralCode,
  referralErrorMessage,
  isReferralDomainRejection,
  REFERRAL_ERROR_MESSAGES,
  PENDING_REFERRAL_STORAGE_KEY,
} from '../referral-capture'
import { ApiError } from '../api-error'

describe('referral-capture', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('captureReferralCode', () => {
    it('captures and persists a well-formed ?ref code', () => {
      expect(captureReferralCode('?ref=ANNA7X')).toBe('ANNA7X')
      expect(readPendingReferralCode()).toBe('ANNA7X')
    })

    it('normalises to upper case and trims', () => {
      expect(captureReferralCode('?ref=%20anna7x%20')).toBe('ANNA7X')
      expect(readPendingReferralCode()).toBe('ANNA7X')
    })

    it('ignores a missing ref param without clearing an existing capture', () => {
      captureReferralCode('?ref=ANNA7X')
      expect(captureReferralCode('?utm_source=vk')).toBeNull()
      expect(readPendingReferralCode()).toBe('ANNA7X')
    })

    it('rejects a code that cannot satisfy the backend CHECK ^[A-Z0-9_-]{3,32}$', () => {
      // too short, illegal chars, too long — never stored, never sent
      expect(captureReferralCode('?ref=AB')).toBeNull()
      expect(captureReferralCode('?ref=bad%20code!')).toBeNull()
      expect(captureReferralCode(`?ref=${'A'.repeat(33)}`)).toBeNull()
      expect(readPendingReferralCode()).toBeNull()
    })

    it('FIRST click wins — a later different ?ref must not hijack the attribution', () => {
      captureReferralCode('?ref=OLDCODE')
      expect(captureReferralCode('?ref=NEWCODE')).toBe('OLDCODE')
      expect(readPendingReferralCode()).toBe('OLDCODE')
    })

    it('re-seeing the SAME code is a no-op refresh, not a rejection', () => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2026-01-01T00:00:00Z'))
      captureReferralCode('?ref=ANNA7X')
      const first = localStorage.getItem(PENDING_REFERRAL_STORAGE_KEY)

      vi.setSystemTime(new Date('2026-01-02T00:00:00Z'))
      expect(captureReferralCode('?ref=anna7x')).toBe('ANNA7X')
      expect(readPendingReferralCode()).toBe('ANNA7X')
      // Same code → the stored payload is untouched (the 30-day window is measured
      // from the FIRST click, so a re-visit must not extend it).
      expect(localStorage.getItem(PENDING_REFERRAL_STORAGE_KEY)).toBe(first)
    })

    it('an EXPIRED stored code is replaceable by a new one', () => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2026-01-01T00:00:00Z'))
      captureReferralCode('?ref=OLDCODE')

      vi.setSystemTime(new Date('2026-03-01T00:00:00Z')) // past the 30-day window
      expect(captureReferralCode('?ref=NEWCODE')).toBe('NEWCODE')
      expect(readPendingReferralCode()).toBe('NEWCODE')
    })

    it('a CORRUPT stored entry self-heals into the new capture', () => {
      localStorage.setItem(PENDING_REFERRAL_STORAGE_KEY, 'not-json')
      expect(captureReferralCode('?ref=NEWCODE')).toBe('NEWCODE')
      expect(readPendingReferralCode()).toBe('NEWCODE')
    })
  })

  describe('readPendingReferralCode', () => {
    it('drops a capture older than the retention window', () => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2026-01-01T00:00:00Z'))
      captureReferralCode('?ref=ANNA7X')
      vi.setSystemTime(new Date('2026-03-01T00:00:00Z'))
      expect(readPendingReferralCode()).toBeNull()
      expect(localStorage.getItem(PENDING_REFERRAL_STORAGE_KEY)).toBeNull()
    })

    it('survives a corrupted storage entry', () => {
      localStorage.setItem(PENDING_REFERRAL_STORAGE_KEY, 'not-json')
      expect(readPendingReferralCode()).toBeNull()
    })
  })

  it('clearPendingReferralCode removes the capture', () => {
    captureReferralCode('?ref=ANNA7X')
    clearPendingReferralCode()
    expect(readPendingReferralCode()).toBeNull()
  })

  describe('error mapping', () => {
    it('has a specific Russian message for every backend REFERRAL_* code', () => {
      expect(Object.keys(REFERRAL_ERROR_MESSAGES).sort()).toEqual([
        'REFERRAL_ALREADY_CLAIMED',
        'REFERRAL_CODE_INVALID',
        'REFERRAL_DISABLED',
        'REFERRAL_NOT_ELIGIBLE',
        'REFERRAL_SELF_CLAIM',
        'REFERRAL_WINDOW_EXPIRED',
      ])
      // No generic fallback: each message must be distinct and non-empty.
      const messages = Object.values(REFERRAL_ERROR_MESSAGES)
      expect(new Set(messages).size).toBe(messages.length)
      for (const m of messages) expect(m.length).toBeGreaterThan(10)
    })

    it('referralErrorMessage resolves an ApiError to its specific message', () => {
      const err = new ApiError({ errorCode: 'REFERRAL_WINDOW_EXPIRED', status: 409 })
      expect(referralErrorMessage(err)).toBe(REFERRAL_ERROR_MESSAGES.REFERRAL_WINDOW_EXPIRED)
    })

    it('referralErrorMessage returns undefined for a non-referral error', () => {
      expect(referralErrorMessage(new Error('boom'))).toBeUndefined()
      expect(referralErrorMessage(new ApiError({ errorCode: 'RATE_LIMITED' }))).toBeUndefined()
    })

    it('isReferralDomainRejection separates a decided rejection from a transient failure', () => {
      expect(isReferralDomainRejection(new ApiError({ errorCode: 'REFERRAL_NOT_ELIGIBLE' }))).toBe(true)
      // network blip / 500 — the capture must be KEPT so the claim can retry
      expect(isReferralDomainRejection(new Error('Network Error'))).toBe(false)
      expect(isReferralDomainRejection(new ApiError({ errorCode: 'INTERNAL_ERROR', status: 500 }))).toBe(false)
    })
  })
})
