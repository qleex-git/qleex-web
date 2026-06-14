import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useMapReverse } from '../useMapReverse'

// Auto-locate-on-open gating: a NEW address prompts geolocation when the map
// loads; editing an existing point must not jump away; fire at most once.
describe('useMapReverse — auto-locate on map load', () => {
  const getCurrentPosition = vi.fn()
  const realNavigator = globalThis.navigator

  beforeEach(() => {
    getCurrentPosition.mockReset()
    // permissions undefined → usePermission stays 'unknown' (not denied) → request proceeds.
    vi.stubGlobal('navigator', { geolocation: { getCurrentPosition }, permissions: undefined })
  })
  afterEach(() => {
    vi.stubGlobal('navigator', realNavigator)
  })

  it('prompts geolocation on map load for a new address', () => {
    const { result } = renderHook(() => useMapReverse({ autoLocate: true }))
    act(() => result.current.handleMapLoad())
    expect(getCurrentPosition).toHaveBeenCalledTimes(1)
  })

  it('does NOT auto-locate when editing an existing point', () => {
    const { result } = renderHook(() =>
      useMapReverse({ autoLocate: true, initialCoords: { lat: 55.76, lng: 37.6 } }),
    )
    act(() => result.current.handleMapLoad())
    expect(getCurrentPosition).not.toHaveBeenCalled()
  })

  it('does NOT auto-locate when the option is off', () => {
    const { result } = renderHook(() => useMapReverse({ autoLocate: false }))
    act(() => result.current.handleMapLoad())
    expect(getCurrentPosition).not.toHaveBeenCalled()
  })

  it('fires at most once per mount', () => {
    const { result } = renderHook(() => useMapReverse({ autoLocate: true }))
    act(() => {
      result.current.handleMapLoad()
      result.current.handleMapLoad()
    })
    expect(getCurrentPosition).toHaveBeenCalledTimes(1)
  })
})
