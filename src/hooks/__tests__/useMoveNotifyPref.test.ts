import { describe, it, expect, beforeEach, vi } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { useMoveNotifyPref } from '../useMoveNotifyPref'

const STORAGE_KEY = 'qleex.calendar.notifyOnMove'

describe('useMoveNotifyPref', () => {
  beforeEach(() => {
    window.localStorage.clear()
    vi.restoreAllMocks()
  })

  it('defaults to ON when nothing is persisted', () => {
    const { result } = renderHook(() => useMoveNotifyPref())
    expect(result.current[0]).toBe(true)
  })

  it('hydrates to OFF from persisted "false" after mount', async () => {
    window.localStorage.setItem(STORAGE_KEY, 'false')
    const { result } = renderHook(() => useMoveNotifyPref())
    await waitFor(() => expect(result.current[0]).toBe(false))
  })

  it('persists the new value to localStorage on update', () => {
    const { result } = renderHook(() => useMoveNotifyPref())
    act(() => result.current[1](false))
    expect(result.current[0]).toBe(false)
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('false')
  })

  it('stays default-ON when localStorage throws', () => {
    vi.spyOn(window.localStorage.__proto__, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    const { result } = renderHook(() => useMoveNotifyPref())
    expect(result.current[0]).toBe(true)
  })
})
