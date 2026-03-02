import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useConnection } from '../useConnection'

describe('useConnection', () => {
  let listeners: Array<() => void>
  let mockConnection: { effectiveType?: string; saveData?: boolean; addEventListener: unknown; removeEventListener: unknown } | undefined

  beforeEach(() => {
    listeners = []
    mockConnection = undefined
  })

  afterEach(() => {
    // Clean up navigator.connection
    Object.defineProperty(navigator, 'connection', {
      writable: true,
      configurable: true,
      value: undefined,
    })
  })

  function setConnection(conn: { effectiveType?: string; saveData?: boolean } | undefined) {
    if (!conn) {
      mockConnection = undefined
    } else {
      mockConnection = {
        ...conn,
        addEventListener: (_: string, cb: () => void) => { listeners.push(cb) },
        removeEventListener: (_: string, cb: () => void) => {
          listeners = listeners.filter(l => l !== cb)
        },
      }
    }
    Object.defineProperty(navigator, 'connection', {
      writable: true,
      configurable: true,
      value: mockConnection,
    })
  }

  it('returns 4g fallback when navigator.connection is absent', () => {
    setConnection(undefined)
    const { result } = renderHook(() => useConnection())
    expect(result.current).toEqual({ effectiveType: '4g', saveData: false, slow: false })
  })

  it('returns slow=true on effectiveType 2g', () => {
    setConnection({ effectiveType: '2g', saveData: false })
    const { result } = renderHook(() => useConnection())
    expect(result.current.effectiveType).toBe('2g')
    expect(result.current.slow).toBe(true)
  })

  it('returns slow=true on effectiveType slow-2g', () => {
    setConnection({ effectiveType: 'slow-2g', saveData: false })
    const { result } = renderHook(() => useConnection())
    expect(result.current.effectiveType).toBe('slow-2g')
    expect(result.current.slow).toBe(true)
  })

  it('returns slow=true when saveData is true even on 4g', () => {
    setConnection({ effectiveType: '4g', saveData: true })
    const { result } = renderHook(() => useConnection())
    expect(result.current.effectiveType).toBe('4g')
    expect(result.current.saveData).toBe(true)
    expect(result.current.slow).toBe(true)
  })

  it('returns slow=false on 4g without saveData', () => {
    setConnection({ effectiveType: '4g', saveData: false })
    const { result } = renderHook(() => useConnection())
    expect(result.current.slow).toBe(false)
  })

  it('reacts to connection change events', () => {
    setConnection({ effectiveType: '4g', saveData: false })
    const { result } = renderHook(() => useConnection())
    expect(result.current.slow).toBe(false)

    act(() => {
      // Simulate network downgrade
      if (mockConnection) mockConnection.effectiveType = '2g'
      listeners.forEach(l => l())
    })

    expect(result.current.slow).toBe(true)
  })
})
