import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { usePermission } from '../usePermission'

describe('usePermission', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('returns unknown when Permissions API unavailable', () => {
    vi.stubGlobal('navigator', { permissions: undefined, geolocation: {} })
    const { result, unmount } = renderHook(() => usePermission('geolocation'))
    expect(result.current.state).toBe('unknown')
    expect(result.current.canRequest).toBe(true)
    expect(result.current.isSupported).toBe(true)
    unmount()
  })

  it('returns unknown without throwing when query is not a function (WebView edge)', () => {
    vi.stubGlobal('navigator', { permissions: { query: undefined }, geolocation: {} })
    const { result, unmount } = renderHook(() => usePermission('geolocation'))
    expect(result.current.state).toBe('unknown')
    unmount()
  })

  it('returns granted when permission is granted', async () => {
    const mockStatus = { state: 'granted', onchange: null }
    vi.stubGlobal('navigator', {
      permissions: { query: vi.fn().mockResolvedValue(mockStatus) },
      geolocation: {},
    })

    const { result, unmount } = renderHook(() => usePermission('geolocation'))
    await waitFor(() => expect(result.current.state).toBe('granted'))
    expect(result.current.isGranted).toBe(true)
    expect(result.current.isDenied).toBe(false)
    expect(result.current.canRequest).toBe(false)
    unmount()
  })

  it('returns unsupported when the capability itself is absent', async () => {
    // No `geolocation` on navigator at all — the one honest 'unsupported'.
    vi.stubGlobal('navigator', {
      permissions: { query: vi.fn().mockResolvedValue({ state: 'prompt', onchange: null }) },
    })

    const { result, unmount } = renderHook(() => usePermission('geolocation'))
    await waitFor(() => expect(result.current.state).toBe('unsupported'))
    expect(result.current.isSupported).toBe(false)
    unmount()
  })

  // Regression guard. permissions.query() rejects with TypeError for any name
  // the engine does not recognise, which says nothing about the capability.
  // Mapping that onto 'unsupported' made the UI announce "ваш браузер не
  // поддерживает геолокацию" and hide the nearby-search controls on a browser
  // that merely could not answer — the user was never even offered the ask.
  it('stays requestable when the query rejects but the capability exists', async () => {
    vi.stubGlobal('navigator', {
      permissions: { query: vi.fn().mockRejectedValue(new TypeError('not supported')) },
      geolocation: {},
    })

    const { result, unmount } = renderHook(() => usePermission('geolocation'))
    await waitFor(() => expect(result.current.state).toBe('unknown'))
    expect(result.current.isSupported).toBe(true)
    expect(result.current.canRequest).toBe(true)
    unmount()
  })

  it('returns denied when permission is denied', async () => {
    const mockStatus = { state: 'denied', onchange: null }
    vi.stubGlobal('navigator', {
      permissions: { query: vi.fn().mockResolvedValue(mockStatus) },
      geolocation: {},
    })

    const { result, unmount } = renderHook(() => usePermission('geolocation'))
    await waitFor(() => expect(result.current.state).toBe('denied'))
    expect(result.current.isDenied).toBe(true)
    expect(result.current.canRequest).toBe(false)
    unmount()
  })

  it('shares ONE query across two simultaneous hooks with the same name', async () => {
    const mockStatus = { state: 'prompt', onchange: null }
    const query = vi.fn().mockResolvedValue(mockStatus)
    vi.stubGlobal('navigator', { permissions: { query }, geolocation: {} })

    const a = renderHook(() => usePermission('geolocation'))
    const b = renderHook(() => usePermission('geolocation'))

    await waitFor(() => expect(a.result.current.state).toBe('prompt'))
    await waitFor(() => expect(b.result.current.state).toBe('prompt'))

    // One shared subscription — query fired exactly once for the two mounts.
    expect(query).toHaveBeenCalledTimes(1)

    a.unmount()
    b.unmount()
  })

  it('fans a single onchange out to all subscribers', async () => {
    const mockStatus: { state: string; onchange: (() => void) | null } = {
      state: 'prompt',
      onchange: null,
    }
    vi.stubGlobal('navigator', {
      permissions: { query: vi.fn().mockResolvedValue(mockStatus) },
      geolocation: {},
    })

    const a = renderHook(() => usePermission('geolocation'))
    const b = renderHook(() => usePermission('geolocation'))

    await waitFor(() => expect(a.result.current.state).toBe('prompt'))
    await waitFor(() => expect(b.result.current.state).toBe('prompt'))

    // Simulate the platform firing the single shared listener.
    act(() => {
      mockStatus.state = 'granted'
      mockStatus.onchange?.()
    })

    expect(a.result.current.state).toBe('granted')
    expect(b.result.current.state).toBe('granted')

    a.unmount()
    b.unmount()
  })

  it('detaches the shared listener only when the last subscriber leaves', async () => {
    const mockStatus: { state: string; onchange: (() => void) | null } = {
      state: 'prompt',
      onchange: null,
    }
    vi.stubGlobal('navigator', {
      permissions: { query: vi.fn().mockResolvedValue(mockStatus) },
      geolocation: {},
    })

    const a = renderHook(() => usePermission('geolocation'))
    const b = renderHook(() => usePermission('geolocation'))

    await waitFor(() => expect(a.result.current.state).toBe('prompt'))
    await waitFor(() => expect(b.result.current.state).toBe('prompt'))

    // First unmount: still one subscriber left → listener stays attached.
    a.unmount()
    expect(mockStatus.onchange).not.toBeNull()

    // Last unmount: listener torn down.
    b.unmount()
    expect(mockStatus.onchange).toBeNull()
  })

  it('re-queries fresh after all subscribers have left', async () => {
    const mockStatus = { state: 'granted', onchange: null }
    const query = vi.fn().mockResolvedValue(mockStatus)
    vi.stubGlobal('navigator', { permissions: { query }, geolocation: {} })
    // This case uses 'notifications' to get a registry entry isolated from the
    // 'geolocation' tests above; its capability probe reads window.Notification.
    vi.stubGlobal('Notification', function Notification() {})

    const first = renderHook(() => usePermission('notifications'))
    await waitFor(() => expect(first.result.current.state).toBe('granted'))
    expect(query).toHaveBeenCalledTimes(1)
    first.unmount()

    // Entry dropped on last unmount → next subscriber queries again.
    const second = renderHook(() => usePermission('notifications'))
    await waitFor(() => expect(second.result.current.state).toBe('granted'))
    expect(query).toHaveBeenCalledTimes(2)
    second.unmount()
  })
})
