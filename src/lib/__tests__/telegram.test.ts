import { describe, it, expect, vi, beforeEach } from 'vitest'
import { isTelegramMiniApp, getRawInitData } from '../telegram'

const mockRetrieveLaunchParams = vi.fn()

vi.mock('@telegram-apps/sdk', () => ({
  retrieveLaunchParams: (...args: unknown[]) => mockRetrieveLaunchParams(...args),
}))

describe('telegram utilities', () => {
  beforeEach(() => {
    mockRetrieveLaunchParams.mockReset()
  })

  describe('isTelegramMiniApp', () => {
    it('returns false when not in Telegram', () => {
      mockRetrieveLaunchParams.mockImplementation(() => { throw new Error('not in TMA') })
      expect(isTelegramMiniApp()).toBe(false)
    })

    it('returns true when retrieveLaunchParams succeeds', () => {
      mockRetrieveLaunchParams.mockReturnValue({ initDataRaw: 'test-init-data' })
      expect(isTelegramMiniApp()).toBe(true)
    })
  })

  describe('getRawInitData', () => {
    it('returns initData string when available', () => {
      mockRetrieveLaunchParams.mockReturnValue({ initDataRaw: 'auth_date=123&hash=abc' })
      expect(getRawInitData()).toBe('auth_date=123&hash=abc')
    })

    it('returns undefined when not in TMA', () => {
      mockRetrieveLaunchParams.mockImplementation(() => { throw new Error('not in TMA') })
      expect(getRawInitData()).toBeUndefined()
    })
  })
})
