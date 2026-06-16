import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

let installChunkReloadGuard: typeof import('../chunk-reload-guard').installChunkReloadGuard

describe('chunk-reload-guard', () => {
  let reloadSpy: ReturnType<typeof vi.fn>

  beforeEach(async () => {
    vi.resetModules()
    sessionStorage.clear()
    reloadSpy = vi.fn()
    Object.defineProperty(window, 'location', {
      value: { ...window.location, reload: reloadSpy },
      writable: true,
      configurable: true,
    })
    ;({ installChunkReloadGuard } = await import('../chunk-reload-guard'))
    installChunkReloadGuard()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  function emitError(error: unknown) {
    window.dispatchEvent(new ErrorEvent('error', { error, message: String(error) }))
  }

  function emitRejection(reason: unknown) {
    // jsdom doesn't ship PromiseRejectionEvent — synthesize a matching event.
    const evt = new Event('unhandledrejection') as Event & { reason: unknown }
    evt.reason = reason
    window.dispatchEvent(evt)
  }

  it('reloads once on a ChunkLoadError', () => {
    const err = new Error('Loading chunk 472 failed.')
    err.name = 'ChunkLoadError'
    emitError(err)
    expect(reloadSpy).toHaveBeenCalledTimes(1)
  })

  it('reloads on a failed dynamic import rejection', () => {
    emitRejection(new Error('Failed to fetch dynamically imported module: /_next/static/chunks/x.js'))
    expect(reloadSpy).toHaveBeenCalledTimes(1)
  })

  it('does not loop within the cooldown window', () => {
    const err = new Error('ChunkLoadError: Loading chunk 1 failed')
    emitError(err)
    emitError(err)
    emitError(err)
    expect(reloadSpy).toHaveBeenCalledTimes(1)
  })

  it('ignores unrelated runtime errors', () => {
    emitError(new TypeError('Cannot read properties of undefined (reading foo)'))
    emitRejection(new Error('Network request failed'))
    expect(reloadSpy).not.toHaveBeenCalled()
  })
})
