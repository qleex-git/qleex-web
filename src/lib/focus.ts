import type { RefObject } from 'react'

export function restoreFocus(
  triggerRef?: RefObject<HTMLElement | null>,
  lastFocusedRef?: RefObject<HTMLElement | null>
) {
  const target = triggerRef?.current ?? lastFocusedRef?.current
  if (!target) return
  setTimeout(() => requestAnimationFrame(() => target.focus()), 0)
}
