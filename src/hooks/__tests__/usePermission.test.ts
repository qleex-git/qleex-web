import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { usePermission } from '../usePermission'

describe('usePermission', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('returns unknown when Permissions API unavailable', () => {
    vi.stubGlobal('navigator', { permissions: undefined, geolocation: {} })
    const { result } = renderHook(() => usePermission('geolocation'))
    expect(result.current.state).toBe('unknown')
    expect(result.current.canRequest).toBe(true)
    vi.unstubAllGlobals()
  })

  it('returns granted when permission is granted', async () => {
    const mockStatus = { state: 'granted', onchange: null }
    vi.stubGlobal('navigator', {
      permissions: { query: vi.fn().mockResolvedValue(mockStatus) },
      geolocation: {},
    })

    const { result } = renderHook(() => usePermission('geolocation'))
    await waitFor(() => expect(result.current.state).toBe('granted'))
    expect(result.current.isGranted).toBe(true)
    expect(result.current.isDenied).toBe(false)
    expect(result.current.canRequest).toBe(false)
    vi.unstubAllGlobals()
  })

  it('returns unsupported when permission query rejects', async () => {
    vi.stubGlobal('navigator', {
      permissions: { query: vi.fn().mockRejectedValue(new TypeError('not supported')) },
    })

    const { result } = renderHook(() => usePermission('camera'))
    await waitFor(() => expect(result.current.state).toBe('unsupported'))
    expect(result.current.isSupported).toBe(false)
    vi.unstubAllGlobals()
  })

  it('returns denied when permission is denied', async () => {
    const mockStatus = { state: 'denied', onchange: null }
    vi.stubGlobal('navigator', {
      permissions: { query: vi.fn().mockResolvedValue(mockStatus) },
    })

    const { result } = renderHook(() => usePermission('geolocation'))
    await waitFor(() => expect(result.current.state).toBe('denied'))
    expect(result.current.isDenied).toBe(true)
    expect(result.current.canRequest).toBe(false)
    vi.unstubAllGlobals()
  })
})
