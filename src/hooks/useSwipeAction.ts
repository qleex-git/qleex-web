import { useCallback, useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { detectGestureDirection } from '@/lib/gesture'
import { hapticTap } from '@/lib/haptics'

export interface SwipeActionState {
  swiping: boolean
  offset: number
  triggered: boolean
  revealed: boolean
}

const NOOP_STATE: SwipeActionState = {
  swiping: false,
  offset: 0,
  triggered: false,
  revealed: false,
}

export function useSwipeAction(
  ref: RefObject<HTMLElement | null>,
  opts: {
    direction: 'left' | 'right'
    threshold?: number
    maxSwipe?: number
    enabled?: boolean
  },
): SwipeActionState & { close: () => void } {
  const { direction, threshold = 80, maxSwipe = 100, enabled = true } = opts
  const isTouchDevice = typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0

  const [state, setState] = useState<SwipeActionState>(NOOP_STATE)

  const startXRef = useRef(0)
  const startYRef = useRef(0)
  const dirRef = useRef<'horizontal' | 'vertical' | 'undecided'>('undecided')
  const hapticFiredRef = useRef(false)

  const close = useCallback(() => {
    setState(NOOP_STATE)
  }, [])

  const isActive = enabled && isTouchDevice

  useEffect(() => {
    if (!isActive) return

    const el = ref.current
    if (!el) return

    function handleTouchStart(e: TouchEvent) {
      // Wave 11a — touchstart fires with at least one touch; under
      // `noUncheckedIndexedAccess` touches[0] is `Touch | undefined`.
      startXRef.current = e.touches[0]!.clientX
      startYRef.current = e.touches[0]!.clientY
      dirRef.current = 'undecided'
      hapticFiredRef.current = false
    }

    function handleTouchMove(e: TouchEvent) {
      if (startXRef.current === 0) return

      const deltaX = e.touches[0]!.clientX - startXRef.current
      const deltaY = e.touches[0]!.clientY - startYRef.current

      if (dirRef.current === 'undecided') {
        dirRef.current = detectGestureDirection(deltaX, deltaY)
        if (dirRef.current === 'vertical') {
          startXRef.current = 0
          return
        }
      }

      if (dirRef.current === 'vertical') return

      // Check direction constraint
      const raw = direction === 'left' ? -deltaX : deltaX
      if (raw <= 0) {
        setState((s) => (s.swiping ? NOOP_STATE : s))
        return
      }

      const clamped = Math.min(raw, maxSwipe)
      const triggered = clamped >= threshold

      if (triggered && !hapticFiredRef.current) {
        hapticFiredRef.current = true
        hapticTap()
      }

      const offset = direction === 'left' ? -clamped : clamped
      setState({ swiping: true, offset, triggered, revealed: false })
    }

    function handleTouchEnd() {
      setState((prev) => {
        if (!prev.swiping) return prev
        if (prev.triggered) {
          // Snap to revealed position
          const revealOffset = direction === 'left' ? -maxSwipe : maxSwipe
          return { swiping: false, offset: revealOffset, triggered: false, revealed: true }
        }
        return NOOP_STATE
      })
      startXRef.current = 0
    }

    el.addEventListener('touchstart', handleTouchStart, { passive: true })
    el.addEventListener('touchmove', handleTouchMove, { passive: true })
    el.addEventListener('touchend', handleTouchEnd, { passive: true })

    return () => {
      el.removeEventListener('touchstart', handleTouchStart)
      el.removeEventListener('touchmove', handleTouchMove)
      el.removeEventListener('touchend', handleTouchEnd)
    }
  }, [isActive, ref, direction, threshold, maxSwipe])

  // Auto-close on outside tap or scroll
  useEffect(() => {
    if (!state.revealed) return

    function handleOutsideTouch(e: TouchEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setState(NOOP_STATE)
      }
    }

    function handleScroll() {
      setState(NOOP_STATE)
    }

    document.addEventListener('touchstart', handleOutsideTouch, { passive: true })
    window.addEventListener('scroll', handleScroll, { passive: true })

    return () => {
      document.removeEventListener('touchstart', handleOutsideTouch)
      window.removeEventListener('scroll', handleScroll)
    }
  }, [state.revealed, ref])

  if (!isActive) return { ...NOOP_STATE, close }

  return { ...state, close }
}
