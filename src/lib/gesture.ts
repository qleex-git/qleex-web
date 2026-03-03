const DEFAULT_DEADZONE = 10

/**
 * Returns gesture direction based on initial movement delta.
 * 'undecided' while within deadzone.
 */
export function detectGestureDirection(
  deltaX: number,
  deltaY: number,
  deadzone = DEFAULT_DEADZONE,
): 'horizontal' | 'vertical' | 'undecided' {
  const absX = Math.abs(deltaX)
  const absY = Math.abs(deltaY)
  const maxDelta = Math.max(absX, absY)

  if (maxDelta < deadzone) return 'undecided'

  return absX > absY ? 'horizontal' : 'vertical'
}

/**
 * Returns true if the element can scroll in the given axis.
 * Checks computed overflow and actual scroll dimensions.
 */
export function isScrollableInAxis(
  element: HTMLElement,
  axis: 'x' | 'y',
): boolean {
  const style = getComputedStyle(element)
  const overflowProp = axis === 'x' ? style.overflowX : style.overflowY
  const isOverflowScrollable =
    overflowProp === 'auto' || overflowProp === 'scroll'

  if (!isOverflowScrollable) return false

  if (axis === 'x') {
    return element.scrollWidth > element.clientWidth
  }
  return element.scrollHeight > element.clientHeight
}
