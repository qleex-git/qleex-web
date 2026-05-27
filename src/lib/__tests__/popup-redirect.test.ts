import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { preOpenPopup, redirectPopup, closePopup } from '../popup-redirect'

describe('popup-redirect', () => {
  let originalOpen: typeof window.open

  beforeEach(() => {
    originalOpen = window.open
  })

  afterEach(() => {
    window.open = originalOpen
  })

  describe('preOpenPopup', () => {
    it('calls window.open with about:blank + noopener,noreferrer', () => {
      const mockWindow = {
        document: { write: vi.fn() },
        closed: false,
      } as unknown as Window
      window.open = vi.fn(() => mockWindow)

      const result = preOpenPopup()

      expect(window.open).toHaveBeenCalledWith('about:blank', '_blank', 'noopener,noreferrer')
      expect(result).toBe(mockWindow)
    })

    it('returns null when popup blocked (window.open returns null)', () => {
      window.open = vi.fn(() => null)
      const result = preOpenPopup()
      expect(result).toBe(null)
    })

    it('writes the placeholder message HTML-escaped (XSS guard)', () => {
      const docWrite = vi.fn()
      window.open = vi.fn(() => ({
        document: { write: docWrite },
        closed: false,
      }) as unknown as Window)

      preOpenPopup('<script>alert(1)</script>')

      expect(docWrite).toHaveBeenCalledOnce()
      const html = docWrite.mock.calls[0]![0]
      expect(html).not.toContain('<script>alert(1)</script>')
      expect(html).toContain('&lt;script&gt;')
    })

    it('survives document.write throwing (Safari cross-origin quirk)', () => {
      window.open = vi.fn(() => ({
        document: { write: () => { throw new Error('cross-origin') } },
        closed: false,
      }) as unknown as Window)

      // Must not throw — caller would crash if it did.
      expect(() => preOpenPopup()).not.toThrow()
    })
  })

  describe('redirectPopup', () => {
    it('calls location.replace on the popup', () => {
      const replace = vi.fn()
      const popup = { closed: false, location: { replace } } as unknown as Window
      redirectPopup(popup, 'https://t.me/QleexBot?start=link_abc')
      expect(replace).toHaveBeenCalledWith('https://t.me/QleexBot?start=link_abc')
    })

    it('no-ops on null popup', () => {
      // Should not throw.
      expect(() => redirectPopup(null, 'https://t.me/x')).not.toThrow()
    })

    it('no-ops on already-closed popup', () => {
      const replace = vi.fn()
      const popup = { closed: true, location: { replace } } as unknown as Window
      redirectPopup(popup, 'https://t.me/x')
      expect(replace).not.toHaveBeenCalled()
    })
  })

  describe('closePopup', () => {
    it('calls .close on the popup', () => {
      const close = vi.fn()
      const popup = { closed: false, close } as unknown as Window
      closePopup(popup)
      expect(close).toHaveBeenCalledOnce()
    })

    it('no-ops on null popup', () => {
      expect(() => closePopup(null)).not.toThrow()
    })

    it('no-ops on already-closed popup', () => {
      const close = vi.fn()
      const popup = { closed: true, close } as unknown as Window
      closePopup(popup)
      expect(close).not.toHaveBeenCalled()
    })

    it('survives .close throwing (cross-origin restriction)', () => {
      const popup = {
        closed: false,
        close: () => { throw new Error('cross-origin') },
      } as unknown as Window
      expect(() => closePopup(popup)).not.toThrow()
    })
  })
})
