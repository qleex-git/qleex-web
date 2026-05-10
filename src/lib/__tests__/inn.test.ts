import { describe, it, expect } from 'vitest'
import { validateInn, innExpectedLength, innErrorMessage } from '@/lib/inn'

describe('validateInn — checksum algorithm parity with backend InnValidator', () => {
  it('accepts published valid 10-digit ООО ИНН', () => {
    expect(validateInn('7736207543')).toBeNull() // Yandex
    expect(validateInn('7707083893')).toBeNull() // Sberbank
  })

  it('accepts a valid 12-digit ИНН', () => {
    expect(validateInn('500100732259')).toBeNull()
  })

  it('rejects non-numeric input', () => {
    expect(validateInn('77AB207543')).toBe('INN_NOT_NUMERIC')
    expect(validateInn('')).toBe('INN_NOT_NUMERIC')
  })

  it('rejects wrong length', () => {
    expect(validateInn('123')).toBe('INN_BAD_LENGTH')
    expect(validateInn('12345678901')).toBe('INN_BAD_LENGTH') // 11 digits
    expect(validateInn('1234567890123')).toBe('INN_BAD_LENGTH')
  })

  it('rejects bad checksum on 10-digit', () => {
    expect(validateInn('7736207544')).toBe('INN_BAD_CHECKSUM')
    expect(validateInn('1234567890')).toBe('INN_BAD_CHECKSUM')
  })

  it('rejects bad checksum on 12-digit', () => {
    expect(validateInn('500100732250')).toBe('INN_BAD_CHECKSUM')
    expect(validateInn('500100732269')).toBe('INN_BAD_CHECKSUM')
    expect(validateInn('123456789012')).toBe('INN_BAD_CHECKSUM')
  })
})

describe('innExpectedLength', () => {
  it('returns 10 for ООО', () => {
    expect(innExpectedLength('OOO')).toBe(10)
  })

  it('returns 12 for НПД and ИП', () => {
    expect(innExpectedLength('NPD')).toBe(12)
    expect(innExpectedLength('IP')).toBe(12)
  })
})

describe('innErrorMessage', () => {
  it('renders Russian message for each error code', () => {
    expect(innErrorMessage('INN_NOT_NUMERIC')).toContain('цифры')
    expect(innErrorMessage('INN_BAD_LENGTH')).toContain('10 или 12')
    expect(innErrorMessage('INN_BAD_CHECKSUM')).toContain('контрольная сумма')
  })
})
