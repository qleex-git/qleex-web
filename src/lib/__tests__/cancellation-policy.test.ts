import { describe, it, expect, vi } from 'vitest'
import { freeCancellationLabel } from '../cancellation-policy'

// The global test setup (src/test/setup.tsx) defaults the payments flag to
// 'true' and restores it after every test, so each case here stubs the env it
// needs explicitly and relies on that reset.
describe('freeCancellationLabel', () => {
  describe('payments ON', () => {
    it('renders the master window when windowHours > 0', () => {
      vi.stubEnv('NEXT_PUBLIC_PAYMENTS_ENABLED', 'true')
      expect(freeCancellationLabel(4)).toBe('Бесплатная отмена за 4 ч')
    })

    it('appends the optional suffix (booking-confirm screen)', () => {
      vi.stubEnv('NEXT_PUBLIC_PAYMENTS_ENABLED', 'true')
      expect(freeCancellationLabel(2, ' до записи')).toBe('Бесплатная отмена за 2 ч до записи')
    })

    it('collapses to "в любое время" when windowHours is 0', () => {
      vi.stubEnv('NEXT_PUBLIC_PAYMENTS_ENABLED', 'true')
      expect(freeCancellationLabel(0)).toBe('Бесплатная отмена в любое время')
      expect(freeCancellationLabel(0, ' до записи')).toBe('Бесплатная отмена в любое время')
    })
  })

  describe('payments OFF (Offline Settlement Mode)', () => {
    it('always shows "в любое время" regardless of windowHours — no deposit cutoff exists', () => {
      vi.stubEnv('NEXT_PUBLIC_PAYMENTS_ENABLED', 'false')
      expect(freeCancellationLabel(4)).toBe('Бесплатная отмена в любое время')
      expect(freeCancellationLabel(24, ' до записи')).toBe('Бесплатная отмена в любое время')
      expect(freeCancellationLabel(0)).toBe('Бесплатная отмена в любое время')
    })
  })
})
