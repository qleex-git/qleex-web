import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook } from '@testing-library/react'
import { act } from 'react'
import { useScrollIntoViewOnFocus } from '../useScrollIntoViewOnFocus'

let mockMotionOK = true
vi.mock('@/components/shared/MotionProvider', () => ({
  useMotion: () => ({ motionOK: mockMotionOK, reduced: !mockMotionOK, slowConnection: false }),
}))
vi.mock('@/lib/analytics', () => ({ track: vi.fn() }))

function createContainer() {
  const container = document.createElement('div')
  document.body.appendChild(container)
  return container
}

function createInput(container: HTMLElement) {
  const input = document.createElement('input')
  container.appendChild(input)
  // Place element below "viewport" so it needs scrolling
  Object.defineProperty(input, 'getBoundingClientRect', {
    value: () => ({ top: 800, bottom: 850, left: 0, right: 300, width: 300, height: 50 }),
  })
  input.scrollIntoView = vi.fn()
  return input
}

describe('useScrollIntoViewOnFocus', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    mockMotionOK = true
    Object.defineProperty(window, 'innerHeight', { value: 800, writable: true })
  })

  afterEach(() => {
    vi.useRealTimers()
    document.body.innerHTML = ''
  })

  it('calls scrollIntoView after focus with delay', () => {
    const container = createContainer()
    const input = createInput(container)
    const ref = { current: container }

    renderHook(() => useScrollIntoViewOnFocus(ref))

    act(() => { input.dispatchEvent(new FocusEvent('focusin', { bubbles: true })) })
    expect(input.scrollIntoView).not.toHaveBeenCalled()

    act(() => { vi.advanceTimersByTime(350) })
    expect(input.scrollIntoView).toHaveBeenCalledTimes(1)
  })

  it('uses block: center by default', () => {
    const container = createContainer()
    const input = createInput(container)
    const ref = { current: container }

    renderHook(() => useScrollIntoViewOnFocus(ref))

    act(() => { input.dispatchEvent(new FocusEvent('focusin', { bubbles: true })) })
    act(() => { vi.advanceTimersByTime(350) })

    expect(input.scrollIntoView).toHaveBeenCalledWith(
      expect.objectContaining({ block: 'center' }),
    )
  })

  it('uses behavior: auto when reduced motion', () => {
    mockMotionOK = false
    const container = createContainer()
    const input = createInput(container)
    const ref = { current: container }

    renderHook(() => useScrollIntoViewOnFocus(ref))

    act(() => { input.dispatchEvent(new FocusEvent('focusin', { bubbles: true })) })
    act(() => { vi.advanceTimersByTime(350) })

    expect(input.scrollIntoView).toHaveBeenCalledWith(
      expect.objectContaining({ behavior: 'auto' }),
    )
  })

  it('respects custom scrollContainer', () => {
    const container = createContainer()
    const scrollParent = document.createElement('div')
    container.appendChild(scrollParent)
    const input = createInput(scrollParent)
    const ref = { current: container }
    const scrollRef = { current: scrollParent }

    const addSpy = vi.spyOn(scrollParent, 'addEventListener')
    renderHook(() => useScrollIntoViewOnFocus(ref, { scrollContainer: scrollRef }))

    expect(addSpy).toHaveBeenCalledWith('focusin', expect.any(Function))

    act(() => { input.dispatchEvent(new FocusEvent('focusin', { bubbles: true })) })
    act(() => { vi.advanceTimersByTime(350) })
    expect(input.scrollIntoView).toHaveBeenCalled()
  })

  it('cleans up timer on unmount', () => {
    const container = createContainer()
    const input = createInput(container)
    const ref = { current: container }

    const { unmount } = renderHook(() => useScrollIntoViewOnFocus(ref))

    act(() => { input.dispatchEvent(new FocusEvent('focusin', { bubbles: true })) })
    unmount()
    act(() => { vi.advanceTimersByTime(500) })

    expect(input.scrollIntoView).not.toHaveBeenCalled()
  })

  it('no-op when enabled=false', () => {
    const container = createContainer()
    const input = createInput(container)
    const ref = { current: container }

    renderHook(() => useScrollIntoViewOnFocus(ref, { enabled: false }))

    act(() => { input.dispatchEvent(new FocusEvent('focusin', { bubbles: true })) })
    act(() => { vi.advanceTimersByTime(500) })

    expect(input.scrollIntoView).not.toHaveBeenCalled()
  })

  it('skips scroll when element already visible', () => {
    const container = createContainer()
    const input = document.createElement('input')
    container.appendChild(input)
    // Element is within visible viewport (above keyboard zone)
    Object.defineProperty(input, 'getBoundingClientRect', {
      value: () => ({ top: 100, bottom: 150, left: 0, right: 300, width: 300, height: 50 }),
    })
    input.scrollIntoView = vi.fn()
    const ref = { current: container }

    renderHook(() => useScrollIntoViewOnFocus(ref))

    act(() => { input.dispatchEvent(new FocusEvent('focusin', { bubbles: true })) })
    act(() => { vi.advanceTimersByTime(500) })

    expect(input.scrollIntoView).not.toHaveBeenCalled()
  })
})
