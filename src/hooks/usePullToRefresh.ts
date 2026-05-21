import { useCallback, useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { detectGestureDirection } from '@/lib/gesture'
import { hapticTap } from '@/lib/haptics'

export interface PullToRefreshState {
  pulling: boolean
  pullDistance: number
  refreshing: boolean
  armed: boolean
}

const NOOP_STATE: PullToRefreshState = {
  pulling: false,
  pullDistance: 0,
  refreshing: false,
  armed: false,
}

export function usePullToRefresh(
  containerRef: RefObject<HTMLElement | null>,
  opts: {
    onRefresh: () => Promise<void>
    threshold?: number
    maxPull?: number
    enabled?: boolean
  },
): PullToRefreshState {
  const { onRefresh, threshold = 80, maxPull = 120, enabled = true } = opts

  const isMobile = useMediaQuery('(max-width: 767px)')
  const isTouchDevice = typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0

  const [state, setState] = useState<PullToRefreshState>(NOOP_STATE)

  const startYRef = useRef(0)
  const startXRef = useRef(0)
  const directionRef = useRef<'horizontal' | 'vertical' | 'undecided'>('undecided')
  const hapticFiredRef = useRef(false)
  const mountedRef = useRef(true)
  const refreshingRef = useRef(false)

  const onRefreshRef = useRef(onRefresh)
  useEffect(() => { onRefreshRef.current = onRefresh }, [onRefresh])

  const isActive = enabled && isMobile && isTouchDevice

  const applyResistance = useCallback(
    (raw: number) => {
      const resisted =
        raw < threshold ? raw : threshold + (raw - threshold) * 0.35
      return Math.min(resisted, maxPull)
    },
    [threshold, maxPull],
  )

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  useEffect(() => {
    if (!isActive) return

    const container = containerRef.current
    if (!container) return

    function handleTouchStart(e: TouchEvent) {
      if (refreshingRef.current) return
      // Only activate when scrolled to top
      const scrollTop =
        container!.scrollTop || document.documentElement.scrollTop || 0
      if (scrollTop > 0) return

      // Wave 11a — TouchEvent.touches[0] is non-null for the touchstart
      // path that fired this handler (single-touch invariant). Same for
      // touchmove below.
      startYRef.current = e.touches[0]!.clientY
      startXRef.current = e.touches[0]!.clientX
      directionRef.current = 'undecided'
      hapticFiredRef.current = false
    }

    function handleTouchMove(e: TouchEvent) {
      if (refreshingRef.current) return
      if (startYRef.current === 0) return

      const currentY = e.touches[0]!.clientY
      const currentX = e.touches[0]!.clientX
      const deltaY = currentY - startYRef.current
      const deltaX = currentX - startXRef.current

      // Direction lock
      if (directionRef.current === 'undecided') {
        directionRef.current = detectGestureDirection(deltaX, deltaY)
        if (directionRef.current === 'horizontal') {
          startYRef.current = 0
          return
        }
      }

      if (directionRef.current === 'horizontal') return

      // Only pull down
      if (deltaY <= 0) {
        setState((s) => (s.pulling ? NOOP_STATE : s))
        return
      }

      e.preventDefault()

      const distance = applyResistance(deltaY)
      const armed = distance >= threshold

      if (armed && !hapticFiredRef.current) {
        hapticFiredRef.current = true
        hapticTap()
      }

      setState({ pulling: true, pullDistance: distance, refreshing: false, armed })
    }

    function handleTouchEnd() {
      if (refreshingRef.current) return

      setState((prev) => {
        if (!prev.armed) {
          startYRef.current = 0
          startXRef.current = 0
          return NOOP_STATE
        }

        // Trigger refresh
        refreshingRef.current = true
        startYRef.current = 0
        startXRef.current = 0

        onRefreshRef
          .current()
          .catch(() => {
            // Error handled by caller via toast
          })
          .finally(() => {
            refreshingRef.current = false
            if (mountedRef.current) setState(NOOP_STATE)
          })

        return { pulling: false, pullDistance: prev.pullDistance, refreshing: true, armed: false }
      })
    }

    container.addEventListener('touchstart', handleTouchStart, { passive: true })
    container.addEventListener('touchmove', handleTouchMove, { passive: false })
    container.addEventListener('touchend', handleTouchEnd, { passive: true })

    return () => {
      container.removeEventListener('touchstart', handleTouchStart)
      container.removeEventListener('touchmove', handleTouchMove)
      container.removeEventListener('touchend', handleTouchEnd)
    }
  }, [isActive, containerRef, threshold, applyResistance])

  if (!isActive) return NOOP_STATE

  return state
}
