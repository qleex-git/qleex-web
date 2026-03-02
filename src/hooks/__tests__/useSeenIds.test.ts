import { describe, it, expect } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useSeenIds } from '../useSeenIds'

describe('useSeenIds', () => {
  it('markSeen and isSeen work correctly', () => {
    const { result } = renderHook(() => useSeenIds('test-scope-a'))
    expect(result.current.isSeen('id1')).toBe(false)
    result.current.markSeen('id1')
    expect(result.current.isSeen('id1')).toBe(true)
  })

  it('persists across unmount/remount for same scope', () => {
    const { result, unmount } = renderHook(() => useSeenIds('test-scope-b'))
    result.current.markSeen('id1')
    unmount()

    const { result: result2 } = renderHook(() => useSeenIds('test-scope-b'))
    expect(result2.current.isSeen('id1')).toBe(true)
  })

  it('different scopes are independent', () => {
    const { result: r1 } = renderHook(() => useSeenIds('scope-x'))
    const { result: r2 } = renderHook(() => useSeenIds('scope-y'))

    r1.current.markSeen('id1')
    expect(r1.current.isSeen('id1')).toBe(true)
    expect(r2.current.isSeen('id1')).toBe(false)
  })

  it('tracks multiple IDs', () => {
    const { result } = renderHook(() => useSeenIds('test-scope-c'))
    result.current.markSeen('a')
    result.current.markSeen('b')
    expect(result.current.isSeen('a')).toBe(true)
    expect(result.current.isSeen('b')).toBe(true)
    expect(result.current.isSeen('c')).toBe(false)
  })
})
