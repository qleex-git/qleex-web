import { describe, it, expect } from 'vitest'
import {
  getAllCountries,
  flagEmoji,
  buildPhoneMask,
  detectCountryFromDigits,
} from '../phone-countries'

describe('phone-countries', () => {
  describe('flagEmoji()', () => {
    it('returns Russian flag for RU', () => {
      expect(flagEmoji('RU')).toBe('🇷🇺')
    })

    it('returns US flag for US', () => {
      expect(flagEmoji('US')).toBe('🇺🇸')
    })
  })

  describe('getAllCountries()', () => {
    it('returns non-empty array', () => {
      const countries = getAllCountries()
      expect(countries.length).toBeGreaterThan(50)
    })

    it('includes Russia with +7', () => {
      const ru = getAllCountries().find((c) => c.iso === 'RU')
      expect(ru).toBeDefined()
      expect(ru!.dialCode).toBe('+7')
    })

    it('each country has required fields', () => {
      const c = getAllCountries()[0]
      expect(c).toHaveProperty('iso')
      expect(c).toHaveProperty('name')
      expect(c).toHaveProperty('dialCode')
      expect(c).toHaveProperty('flag')
      expect(c).toHaveProperty('mask')
      expect(c).toHaveProperty('digits')
    })

    it('caches result (returns same reference)', () => {
      const a = getAllCountries()
      const b = getAllCountries()
      expect(a).toBe(b)
    })
  })

  describe('buildPhoneMask()', () => {
    it('fills mask with provided digits', () => {
      const { filled, ghost } = buildPhoneMask('912', '(000) 000-00-00')
      expect(filled).toBe('(912) ')
      expect(ghost).toBe('000-00-00')
    })

    it('returns leading separator + ghost when no digits', () => {
      // buildPhoneMask treats leading non-digit chars as filled until the first digit slot
      const { filled, ghost } = buildPhoneMask('', '(000) 000-00-00')
      expect(filled).toBe('(')
      expect(ghost).toBe('000) 000-00-00')
    })

    it('fills complete mask', () => {
      const { filled, ghost } = buildPhoneMask('9123456789', '(000) 000-00-00')
      expect(filled).toBe('(912) 345-67-89')
      expect(ghost).toBe('')
    })
  })

  describe('detectCountryFromDigits()', () => {
    it('returns null for empty string', () => {
      expect(detectCountryFromDigits('')).toBeNull()
    })

    it('detects Russia for 79...', () => {
      const c = detectCountryFromDigits('79123456789')
      expect(c).not.toBeNull()
      expect(c!.iso).toBe('RU')
    })

    it('+7 disambiguates: 77... → KZ (Kazakhstan)', () => {
      const c = detectCountryFromDigits('77001234567')
      expect(c).not.toBeNull()
      expect(c!.iso).toBe('KZ')
    })

    it('+7 disambiguates: 76... → KZ (Kazakhstan)', () => {
      const c = detectCountryFromDigits('76001234567')
      expect(c).not.toBeNull()
      expect(c!.iso).toBe('KZ')
    })

    it('detects US for 1...', () => {
      const c = detectCountryFromDigits('12025551234')
      expect(c).not.toBeNull()
      expect(c!.iso).toBe('US')
    })
  })
})
