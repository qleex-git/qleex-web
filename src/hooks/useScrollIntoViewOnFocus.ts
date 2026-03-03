import { useEffect, useRef, type RefObject } from 'react'
import { useMotion } from '@/components/shared/MotionProvider'
import { track } from '@/lib/analytics'

interface Options {
  block?: ScrollLogicalPosition
  delay?: number
  enabled?: boolean
  scrollContainer?: RefObject<HTMLElement | null>
}

const KEYBOARD_HEIGHT_RATIO = 0.4

function isInViewport(el: HTMLElement): boolean {
  const rect = el.getBoundingClientRect()
  const visibleHeight = window.innerHeight * (1 - KEYBOARD_HEIGHT_RATIO)
  return rect.top >= 0 && rect.bottom <= visibleHeight
}

export function useScrollIntoViewOnFocus(
  containerRef: RefObject<HTMLElement | null>,
  opts?: Options,
) {
  const { block = 'center', delay = 350, enabled = true, scrollContainer } = opts ?? {}
  const { motionOK } = useMotion()
  const hasTracked = useRef(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return

    const container = containerRef.current
    if (!container) return

    function handleFocusIn(e: FocusEvent) {
      const target = e.target
      if (!(target instanceof HTMLElement)) return

      const tag = target.tagName.toLowerCase()
      if (tag !== 'input' && tag !== 'textarea' && tag !== 'select') return

      // Debounce rapid focus switches
      if (timerRef.current) clearTimeout(timerRef.current)

      timerRef.current = setTimeout(() => {
        if (isInViewport(target)) return

        target.scrollIntoView({
          block,
          behavior: motionOK ? 'smooth' : 'auto',
        })

        if (!hasTracked.current) {
          hasTracked.current = true
          track('ios_focus_scroll', { page: window.location.pathname, tag })
        }
      }, delay)
    }

    // Use explicit scroll container, data attribute, or document
    const listenTarget = scrollContainer?.current
      ?? container.closest('[data-scroll-container]')
      ?? container

    const listener = handleFocusIn as EventListener
    listenTarget.addEventListener('focusin', listener)
    return () => {
      listenTarget.removeEventListener('focusin', listener)
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [containerRef, block, delay, enabled, motionOK, scrollContainer])
}
