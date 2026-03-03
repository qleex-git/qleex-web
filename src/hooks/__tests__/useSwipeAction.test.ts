import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useSwipeAction } from '../useSwipeAction'

vi.mock('@/lib/gesture', () => ({
  detectGestureDirection: (dx: number, dy: number) => {
    const max = Math.max(Math.abs(dx), Math.abs(dy))
    if (max < 10) return 'undecided'
    return Math.abs(dx) > Math.abs(dy) ? 'horizontal' : 'vertical'
  },
}))
const hapticTap = vi.fn()
vi.mock('@/lib/haptics', () => ({ hapticTap: () => hapticTap() }))

function createEl(): HTMLDivElement {
  const el = document.createElement('div')
  document.body.appendChild(el)
  return el
}

function dispatchTouch(el: HTMLElement, type: string, clientX: number, clientY = 200) {
  const touchInit = {
    clientX, clientY, identifier: 0, target: el,
    pageX: clientX, pageY: clientY, screenX: clientX, screenY: clientY,
    radiusX: 0, radiusY: 0, rotationAngle: 0, force: 0,
  } as Touch
  el.dispatchEvent(new TouchEvent(type, {
    bubbles: true, cancelable: true,
    touches: type === 'touchend' ? [] : [touchInit],
    changedTouches: [touchInit],
  }))
}

describe('useSwipeAction', () => {
  const origMaxTouchPoints = Object.getOwnPropertyDescriptor(navigator, 'maxTouchPoints')

  beforeEach(() => {
    Object.defineProperty(navigator, 'maxTouchPoints', { value: 5, configurable: true })
    hapticTap.mockClear()
  })

  afterEach(() => {
    if (origMaxTouchPoints) Object.defineProperty(navigator, 'maxTouchPoints', origMaxTouchPoints)
    document.body.innerHTML = ''
  })

  it('returns initial state', () => {
    const el = createEl()
    const { result } = renderHook(() =>
      useSwipeAction({ current: el }, { direction: 'left' }),
    )
    expect(result.current.swiping).toBe(false)
    expect(result.current.offset).toBe(0)
    expect(result.current.triggered).toBe(false)
    expect(result.current.revealed).toBe(false)
  })

  it('updates offset on left swipe', () => {
    const el = createEl()
    const { result } = renderHook(() =>
      useSwipeAction({ current: el }, { direction: 'left' }),
    )

    act(() => { dispatchTouch(el, 'touchstart', 300) })
    act(() => { dispatchTouch(el, 'touchmove', 240) }) // 60px left

    expect(result.current.swiping).toBe(true)
    expect(result.current.offset).toBeLessThan(0)
  })

  it('caps at maxSwipe', () => {
    const el = createEl()
    const { result } = renderHook(() =>
      useSwipeAction({ current: el }, { direction: 'left', maxSwipe: 100 }),
    )

    act(() => { dispatchTouch(el, 'touchstart', 300) })
    act(() => { dispatchTouch(el, 'touchmove', 50) }) // 250px left, capped at 100

    expect(Math.abs(result.current.offset)).toBeLessThanOrEqual(100)
  })

  it('triggered: true past threshold', () => {
    const el = createEl()
    const { result } = renderHook(() =>
      useSwipeAction({ current: el }, { direction: 'left', threshold: 50 }),
    )

    act(() => { dispatchTouch(el, 'touchstart', 300) })
    act(() => { dispatchTouch(el, 'touchmove', 230) }) // 70px left

    expect(result.current.triggered).toBe(true)
  })

  it('sets revealed on touchend when triggered, does NOT auto-cancel', () => {
    const el = createEl()
    const { result } = renderHook(() =>
      useSwipeAction({ current: el }, { direction: 'left', threshold: 50, maxSwipe: 100 }),
    )

    act(() => { dispatchTouch(el, 'touchstart', 300) })
    act(() => { dispatchTouch(el, 'touchmove', 230) })
    act(() => { dispatchTouch(el, 'touchend', 230) })

    expect(result.current.revealed).toBe(true)
    expect(result.current.offset).toBe(-100) // snapped to maxSwipe
  })

  it('resets offset on touchend below threshold', () => {
    const el = createEl()
    const { result } = renderHook(() =>
      useSwipeAction({ current: el }, { direction: 'left', threshold: 80 }),
    )

    act(() => { dispatchTouch(el, 'touchstart', 300) })
    act(() => { dispatchTouch(el, 'touchmove', 270) }) // 30px, below 80
    act(() => { dispatchTouch(el, 'touchend', 270) })

    expect(result.current.offset).toBe(0)
    expect(result.current.revealed).toBe(false)
  })

  it('no-op when enabled=false', () => {
    const el = createEl()
    const { result } = renderHook(() =>
      useSwipeAction({ current: el }, { direction: 'left', enabled: false }),
    )

    act(() => { dispatchTouch(el, 'touchstart', 300) })
    act(() => { dispatchTouch(el, 'touchmove', 230) })

    expect(result.current.offset).toBe(0)
  })

  it('direction lock: vertical wins', () => {
    const el = createEl()
    const { result } = renderHook(() =>
      useSwipeAction({ current: el }, { direction: 'left' }),
    )

    act(() => { dispatchTouch(el, 'touchstart', 300, 200) })
    act(() => { dispatchTouch(el, 'touchmove', 298, 100) }) // mostly vertical

    expect(result.current.offset).toBe(0)
  })

  it('haptic at threshold crossing (once)', () => {
    const el = createEl()
    renderHook(() =>
      useSwipeAction({ current: el }, { direction: 'left', threshold: 30 }),
    )

    act(() => { dispatchTouch(el, 'touchstart', 300) })
    act(() => { dispatchTouch(el, 'touchmove', 250) }) // 50px, past 30
    act(() => { dispatchTouch(el, 'touchmove', 230) }) // 70px, still past

    expect(hapticTap).toHaveBeenCalledTimes(1)
  })

  it('close() resets revealed state', () => {
    const el = createEl()
    const { result } = renderHook(() =>
      useSwipeAction({ current: el }, { direction: 'left', threshold: 30, maxSwipe: 100 }),
    )

    act(() => { dispatchTouch(el, 'touchstart', 300) })
    act(() => { dispatchTouch(el, 'touchmove', 250) })
    act(() => { dispatchTouch(el, 'touchend', 250) })

    expect(result.current.revealed).toBe(true)

    act(() => { result.current.close() })

    expect(result.current.revealed).toBe(false)
    expect(result.current.offset).toBe(0)
  })
})
