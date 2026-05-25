import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useInstallPrompt } from '../useInstallPrompt'

function mockMatchMedia(standalone: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query === '(display-mode: standalone)' && standalone,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  })
}

describe('useInstallPrompt', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    mockMatchMedia(false)
    // Simulate Android Chrome so isMobile() returns true
    Object.defineProperty(navigator, 'userAgent', {
      value: 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
      writable: true,
      configurable: true,
    })
    // Ensure not iOS
    Object.defineProperty(navigator, 'standalone', { value: undefined, writable: true, configurable: true })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('returns canInstall=false and showIosHint=false by default', () => {
    const { result } = renderHook(() => useInstallPrompt())
    expect(result.current.canInstall).toBe(false)
    expect(result.current.showIosHint).toBe(false)
  })

  it('hides when already in standalone mode', () => {
    mockMatchMedia(true)
    const { result } = renderHook(() => useInstallPrompt())
    expect(result.current.canInstall).toBe(false)
    expect(result.current.showIosHint).toBe(false)
  })

  it('hides when localStorage has installed flag', () => {
    localStorage.setItem('qleex-installed', '1')
    const { result } = renderHook(() => useInstallPrompt())
    expect(result.current.canInstall).toBe(false)
  })

  it('sets canInstall=true on beforeinstallprompt event', () => {
    const { result } = renderHook(() => useInstallPrompt())

    act(() => {
      const event = new Event('beforeinstallprompt', { cancelable: true })
      window.dispatchEvent(event)
    })

    expect(result.current.canInstall).toBe(true)
  })

  it('does not show after session dismiss', () => {
    sessionStorage.setItem('qleex-install-dismissed', '1')
    const { result } = renderHook(() => useInstallPrompt())

    act(() => {
      const event = new Event('beforeinstallprompt', { cancelable: true })
      window.dispatchEvent(event)
    })

    expect(result.current.canInstall).toBe(false)
  })

  it('handles appinstalled event', () => {
    const { result } = renderHook(() => useInstallPrompt())

    act(() => {
      const event = new Event('beforeinstallprompt', { cancelable: true })
      window.dispatchEvent(event)
    })
    expect(result.current.canInstall).toBe(true)

    act(() => {
      window.dispatchEvent(new Event('appinstalled'))
    })
    expect(result.current.canInstall).toBe(false)
    expect(localStorage.getItem('qleex-installed')).toBe('1')
  })

  it('install() calls prompt and clears canInstall', async () => {
    const mockPrompt = vi.fn().mockResolvedValue({ outcome: 'accepted' as const })
    const { result } = renderHook(() => useInstallPrompt())

    act(() => {
      const event = new Event('beforeinstallprompt', { cancelable: true }) as Event & {
        prompt: () => Promise<{ outcome: string }>
      }
      Object.assign(event, { prompt: mockPrompt })
      window.dispatchEvent(event)
    })

    await act(async () => {
      await result.current.install()
    })

    expect(mockPrompt).toHaveBeenCalled()
    expect(result.current.canInstall).toBe(false)
    expect(localStorage.getItem('qleex-installed')).toBe('1')
  })

  it('dismiss() sets sessionStorage and hides for Android', () => {
    const { result } = renderHook(() => useInstallPrompt())

    act(() => {
      const event = new Event('beforeinstallprompt', { cancelable: true })
      window.dispatchEvent(event)
    })
    expect(result.current.canInstall).toBe(true)

    act(() => {
      result.current.dismiss()
    })
    expect(result.current.canInstall).toBe(false)
    expect(sessionStorage.getItem('qleex-install-dismissed')).toBe('1')
  })

  it('detects iOS Safari and shows hint', () => {
    Object.defineProperty(navigator, 'standalone', { value: false, writable: true, configurable: true })
    Object.defineProperty(navigator, 'userAgent', {
      value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
      writable: true,
      configurable: true,
    })

    const { result } = renderHook(() => useInstallPrompt())
    expect(result.current.showIosHint).toBe(true)
  })

  it('dismiss() sets localStorage for iOS hint (permanent)', () => {
    Object.defineProperty(navigator, 'standalone', { value: false, writable: true, configurable: true })
    Object.defineProperty(navigator, 'userAgent', {
      value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
      writable: true,
      configurable: true,
    })

    const { result } = renderHook(() => useInstallPrompt())
    expect(result.current.showIosHint).toBe(true)

    act(() => {
      result.current.dismiss()
    })
    expect(result.current.showIosHint).toBe(false)
    // V67 / PR-1: dismissal moved from device-scoped legacy key to a
    // user-scoped namespaced key. With no logged-in user the hook falls back
    // to the `anon` partition; the value is an ISO timestamp (not '1').
    expect(localStorage.getItem('qleex.installPrompt.anon.dismissedAt')).toMatch(
      /^\d{4}-\d{2}-\d{2}T/,
    )
    // Legacy key is no longer written.
    expect(localStorage.getItem('qleex-install-dismissed')).toBeNull()
  })
})
