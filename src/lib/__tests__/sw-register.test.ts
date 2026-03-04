import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// Must import after mocking process.env
let registerServiceWorker: typeof import('../sw-register').registerServiceWorker
let activateWaitingSW: typeof import('../sw-register').activateWaitingSW

describe('sw-register', () => {
  const originalEnv = process.env.NODE_ENV

  beforeEach(() => {
    vi.resetModules()
  })

  afterEach(() => {
    vi.restoreAllMocks()
    // @ts-expect-error - resetting NODE_ENV
    process.env.NODE_ENV = originalEnv
  })

  it('does not register in development', async () => {
    // @ts-expect-error - setting NODE_ENV
    process.env.NODE_ENV = 'development'
    const mockRegister = vi.fn()
    Object.defineProperty(navigator, 'serviceWorker', {
      value: { register: mockRegister },
      writable: true,
      configurable: true,
    })

    const mod = await import('../sw-register')
    registerServiceWorker = mod.registerServiceWorker
    registerServiceWorker()

    expect(mockRegister).not.toHaveBeenCalled()
  })

  it('does not register without serviceWorker support', async () => {
    // @ts-expect-error - setting NODE_ENV
    process.env.NODE_ENV = 'production'

    // Remove serviceWorker from navigator
    const orig = navigator.serviceWorker
    Object.defineProperty(navigator, 'serviceWorker', {
      value: undefined,
      writable: true,
      configurable: true,
    })

    const mod = await import('../sw-register')
    registerServiceWorker = mod.registerServiceWorker
    registerServiceWorker()

    // Restore
    Object.defineProperty(navigator, 'serviceWorker', {
      value: orig,
      writable: true,
      configurable: true,
    })
  })

  it('calls register on load in production with HTTPS', async () => {
    // @ts-expect-error - setting NODE_ENV
    process.env.NODE_ENV = 'production'

    const mockRegistration = {
      waiting: null,
      addEventListener: vi.fn(),
    }
    const mockRegister = vi.fn().mockResolvedValue(mockRegistration)

    Object.defineProperty(navigator, 'serviceWorker', {
      value: { register: mockRegister, controller: null },
      writable: true,
      configurable: true,
    })

    Object.defineProperty(window, 'location', {
      value: { protocol: 'https:', hostname: 'qleex.com' },
      writable: true,
      configurable: true,
    })

    const mod = await import('../sw-register')
    registerServiceWorker = mod.registerServiceWorker
    registerServiceWorker()

    // Trigger load event
    window.dispatchEvent(new Event('load'))

    // Allow async microtask to complete
    await vi.waitFor(() => {
      expect(mockRegister).toHaveBeenCalledWith('/sw.js', { scope: '/' })
    })
  })

  it('dispatches sw-update-available if waiting SW exists', async () => {
    // @ts-expect-error - setting NODE_ENV
    process.env.NODE_ENV = 'production'

    const mockRegistration = {
      waiting: { postMessage: vi.fn() },
      addEventListener: vi.fn(),
    }
    const mockRegister = vi.fn().mockResolvedValue(mockRegistration)
    const dispatchSpy = vi.spyOn(window, 'dispatchEvent')

    Object.defineProperty(navigator, 'serviceWorker', {
      value: { register: mockRegister, controller: {} },
      writable: true,
      configurable: true,
    })

    Object.defineProperty(window, 'location', {
      value: { protocol: 'https:', hostname: 'qleex.com' },
      writable: true,
      configurable: true,
    })

    const mod = await import('../sw-register')
    registerServiceWorker = mod.registerServiceWorker
    registerServiceWorker()

    window.dispatchEvent(new Event('load'))

    await vi.waitFor(() => {
      const events = dispatchSpy.mock.calls.map(c => (c[0] as Event).type)
      expect(events).toContain('sw-update-available')
    })
  })

  it('activateWaitingSW sends SKIP_WAITING message', async () => {
    const mockPostMessage = vi.fn()
    const readyPromise = Promise.resolve({ waiting: { postMessage: mockPostMessage } })

    Object.defineProperty(navigator, 'serviceWorker', {
      value: {
        ready: readyPromise,
        addEventListener: vi.fn(),
      },
      writable: true,
      configurable: true,
    })

    const mod = await import('../sw-register')
    activateWaitingSW = mod.activateWaitingSW
    activateWaitingSW()

    await readyPromise
    expect(mockPostMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' })
  })
})
