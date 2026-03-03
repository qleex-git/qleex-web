import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { usePullToRefresh } from '../usePullToRefresh'

let mockIsMobile = true
vi.mock('@/hooks/useMediaQuery', () => ({
  useMediaQuery: () => mockIsMobile,
}))
vi.mock('@/lib/gesture', () => ({
  detectGestureDirection: (dx: number, dy: number) => {
    const max = Math.max(Math.abs(dx), Math.abs(dy))
    if (max < 10) return 'undecided'
    return Math.abs(dx) > Math.abs(dy) ? 'horizontal' : 'vertical'
  },
}))
vi.mock('@/lib/haptics', () => ({
  hapticTap: vi.fn(),
}))

function createContainer(): HTMLDivElement {
  const el = document.createElement('div')
  Object.defineProperty(el, 'scrollTop', { value: 0, writable: true, configurable: true })
  document.body.appendChild(el)
  return el
}

function dispatchTouch(el: HTMLElement, type: string, clientY: number, clientX = 100) {
  const touchInit = {
    clientY, clientX, identifier: 0, target: el,
    pageX: clientX, pageY: clientY, screenX: clientX, screenY: clientY,
    radiusX: 0, radiusY: 0, rotationAngle: 0, force: 0,
  } as Touch
  const event = new TouchEvent(type, {
    bubbles: true,
    cancelable: true,
    touches: type === 'touchend' ? [] : [touchInit],
    changedTouches: [touchInit],
  })
  el.dispatchEvent(event)
}

describe('usePullToRefresh', () => {
  const origMaxTouchPoints = Object.getOwnPropertyDescriptor(navigator, 'maxTouchPoints')

  beforeEach(() => {
    mockIsMobile = true
    Object.defineProperty(navigator, 'maxTouchPoints', { value: 5, configurable: true })
    Object.defineProperty(document.documentElement, 'scrollTop', { value: 0, configurable: true, writable: true })
  })

  afterEach(() => {
    if (origMaxTouchPoints) {
      Object.defineProperty(navigator, 'maxTouchPoints', origMaxTouchPoints)
    }
    document.body.innerHTML = ''
  })

  it('returns initial state', () => {
    const el = createContainer()
    const onRefresh = vi.fn().mockResolvedValue(undefined)
    const { result } = renderHook(() => usePullToRefresh({ current: el }, { onRefresh }))
    expect(result.current).toEqual({ pulling: false, pullDistance: 0, refreshing: false, armed: false })
  })

  it('activates on touchstart+touchmove when scrollTop=0 and deltaY>0', () => {
    const el = createContainer()
    const onRefresh = vi.fn().mockResolvedValue(undefined)
    const { result } = renderHook(() => usePullToRefresh({ current: el }, { onRefresh }))

    act(() => { dispatchTouch(el, 'touchstart', 100) })
    act(() => { dispatchTouch(el, 'touchmove', 160) }) // 60px down (past 10px deadzone)

    expect(result.current.pulling).toBe(true)
    expect(result.current.pullDistance).toBeGreaterThan(0)
  })

  it('does NOT activate when scrollTop > 0', () => {
    const el = createContainer()
    Object.defineProperty(el, 'scrollTop', { value: 100, writable: true, configurable: true })
    const onRefresh = vi.fn().mockResolvedValue(undefined)
    const { result } = renderHook(() => usePullToRefresh({ current: el }, { onRefresh }))

    act(() => { dispatchTouch(el, 'touchstart', 100) })
    act(() => { dispatchTouch(el, 'touchmove', 160) })

    expect(result.current.pulling).toBe(false)
  })

  it('does NOT activate for upward swipe', () => {
    const el = createContainer()
    const onRefresh = vi.fn().mockResolvedValue(undefined)
    const { result } = renderHook(() => usePullToRefresh({ current: el }, { onRefresh }))

    act(() => { dispatchTouch(el, 'touchstart', 200) })
    act(() => { dispatchTouch(el, 'touchmove', 150) })

    expect(result.current.pulling).toBe(false)
  })

  it('direction lock: horizontal first movement aborts', () => {
    const el = createContainer()
    const onRefresh = vi.fn().mockResolvedValue(undefined)
    const { result } = renderHook(() => usePullToRefresh({ current: el }, { onRefresh }))

    act(() => { dispatchTouch(el, 'touchstart', 100, 100) })
    // Large horizontal, small vertical
    act(() => { dispatchTouch(el, 'touchmove', 105, 200) })

    expect(result.current.pullDistance).toBe(0)
  })

  it('applies nonlinear resistance for large pulls', () => {
    const el = createContainer()
    const onRefresh = vi.fn().mockResolvedValue(undefined)
    const { result } = renderHook(() =>
      usePullToRefresh({ current: el }, { onRefresh, threshold: 80, maxPull: 120 }),
    )

    act(() => { dispatchTouch(el, 'touchstart', 100) })
    act(() => { dispatchTouch(el, 'touchmove', 300) }) // 200px raw

    expect(result.current.pullDistance).toBeLessThan(200)
    expect(result.current.pullDistance).toBeLessThanOrEqual(120)
  })

  it('armed: true when pullDistance >= threshold', () => {
    const el = createContainer()
    const onRefresh = vi.fn().mockResolvedValue(undefined)
    const { result } = renderHook(() =>
      usePullToRefresh({ current: el }, { onRefresh, threshold: 40 }),
    )

    act(() => { dispatchTouch(el, 'touchstart', 100) })
    act(() => { dispatchTouch(el, 'touchmove', 200) }) // 100px, well past 40

    expect(result.current.armed).toBe(true)
  })

  it('calls onRefresh on touchend when armed', async () => {
    const el = createContainer()
    const onRefresh = vi.fn().mockResolvedValue(undefined)
    const { result } = renderHook(() =>
      usePullToRefresh({ current: el }, { onRefresh, threshold: 30 }),
    )

    act(() => { dispatchTouch(el, 'touchstart', 100) })
    act(() => { dispatchTouch(el, 'touchmove', 200) })
    expect(result.current.armed).toBe(true)

    await act(async () => { dispatchTouch(el, 'touchend', 200) })
    expect(onRefresh).toHaveBeenCalledTimes(1)
  })

  it('resets pullDistance on touchend below threshold', () => {
    const el = createContainer()
    const onRefresh = vi.fn().mockResolvedValue(undefined)
    const { result } = renderHook(() =>
      usePullToRefresh({ current: el }, { onRefresh, threshold: 80 }),
    )

    act(() => { dispatchTouch(el, 'touchstart', 100) })
    act(() => { dispatchTouch(el, 'touchmove', 130) }) // 30px, below 80
    expect(result.current.armed).toBe(false)

    act(() => { dispatchTouch(el, 'touchend', 130) })
    expect(result.current.pullDistance).toBe(0)
    expect(onRefresh).not.toHaveBeenCalled()
  })

  it('refreshing=true during promise, resets after resolve', async () => {
    const el = createContainer()
    let resolve!: () => void
    const onRefresh = vi.fn(() => new Promise<void>((r) => { resolve = r }))
    const { result } = renderHook(() =>
      usePullToRefresh({ current: el }, { onRefresh, threshold: 30 }),
    )

    act(() => { dispatchTouch(el, 'touchstart', 100) })
    act(() => { dispatchTouch(el, 'touchmove', 200) })
    act(() => { dispatchTouch(el, 'touchend', 200) })

    expect(result.current.refreshing).toBe(true)

    await act(async () => { resolve() })
    expect(result.current.refreshing).toBe(false)
    expect(result.current.pullDistance).toBe(0)
  })

  it('no-op on desktop (maxTouchPoints=0)', () => {
    Object.defineProperty(navigator, 'maxTouchPoints', { value: 0, configurable: true })
    mockIsMobile = false
    const el = createContainer()
    const onRefresh = vi.fn().mockResolvedValue(undefined)
    const { result } = renderHook(() => usePullToRefresh({ current: el }, { onRefresh }))
    expect(result.current).toEqual({ pulling: false, pullDistance: 0, refreshing: false, armed: false })
  })
})
