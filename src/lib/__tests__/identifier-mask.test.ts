import { describe, it, expect } from 'vitest'
import { maskEmail, maskPhone } from '../identifier-mask'

describe('maskEmail', () => {
  it('masks normal email keeping head + domain', () => {
    expect(maskEmail('alice@example.com')).toBe('a••••@example.com')
  })

  it('caps bullet run at 6 for long local parts', () => {
    // local = "very-long-local-part" (20 chars) → head + 6 bullets max
    expect(maskEmail('very-long-local-part@example.com')).toBe('v••••••@example.com')
  })

  it('handles single-char local part (1 bullet floor)', () => {
    expect(maskEmail('a@example.com')).toBe('a•@example.com')
  })

  it('returns empty string for null / undefined / empty', () => {
    expect(maskEmail(null)).toBe('')
    expect(maskEmail(undefined)).toBe('')
    expect(maskEmail('')).toBe('')
  })

  it('returns original for malformed (no @)', () => {
    expect(maskEmail('not-an-email')).toBe('not-an-email')
  })

  it('returns original for email starting with @ (no local part)', () => {
    expect(maskEmail('@example.com')).toBe('@example.com')
  })

  it('uses LAST @ when address has multiple (legitimate per RFC for routed)', () => {
    // a@b@example.com → head=a, domain=@example.com after lastIndexOf
    expect(maskEmail('a@b@example.com')).toBe('a••@example.com')
  })

  it('preserves full domain (recognition is the point)', () => {
    expect(maskEmail('alice@mail.qleex.co')).toContain('@mail.qleex.co')
  })
})

describe('maskPhone', () => {
  it('masks RU canonical 11-digit number with conventional spacing', () => {
    expect(maskPhone('+79991234567')).toBe('+7 ••• ••• •• 67')
  })

  it('strips non-digit chars before masking', () => {
    expect(maskPhone('+7 (999) 123-45-67')).toBe('+7 ••• ••• •• 67')
  })

  it('handles 11-digit US E.164 (hits canonical spacing branch)', () => {
    // +12025551234 has 11 digits — same length as RU canonical, so hits the
    // RU-spacing branch. Country prefix is "1" (US).
    expect(maskPhone('+12025551234')).toBe('+1 ••• ••• •• 34')
  })

  it('handles 12-digit UK number with compact mask', () => {
    expect(maskPhone('+447911123456')).toBe('+4•••••••••56')
  })

  it('normalises RU 8-prefix to +7 so country digit is honest', () => {
    // 89991234567 (vernacular RU storage) → should mask as if it were +7991…
    // Without normalisation the leading "8" would render as "+8 ..." which is
    // a fabricated international code.
    expect(maskPhone('89991234567')).toBe('+7 ••• ••• •• 67')
  })

  it('handles short numbers (4+ digits) compactly', () => {
    expect(maskPhone('1234')).toBe('+1•34')
  })

  it('returns original for too-short input (< 4 digits)', () => {
    expect(maskPhone('+12')).toBe('+12')
    expect(maskPhone('99')).toBe('99')
  })

  it('returns empty for null / undefined / empty', () => {
    expect(maskPhone(null)).toBe('')
    expect(maskPhone(undefined)).toBe('')
    expect(maskPhone('')).toBe('')
  })

  it('never reveals the operator-block first digit (mobile vs landline)', () => {
    // Reviewer-flagged: revealing 9 vs 8 leaks mobile vs landline.
    // For RU canonical 11-digit our mask must NOT show the second digit.
    const masked = maskPhone('+79991234567')
    expect(masked).not.toMatch(/^\+7\s9/) // first masked block must not show "9"
  })

  it('reveals exactly last 2 digits, no more', () => {
    const masked = maskPhone('+79991234567')
    // Last 4 chars of digits = "4567" — only "67" should be visible
    expect(masked.endsWith('67')).toBe(true)
    expect(masked.includes('45')).toBe(false)
  })
})
