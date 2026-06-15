'use client'

import { useEffect, useRef, useState } from 'react'

/**
 * Tracks vertical scroll direction for hide-on-scroll chrome (e.g. a filter FAB
 * that drops away while scrolling down and returns on scroll up).
 *
 * - Returns `'up'` until the user scrolls past `threshold`px, then reflects the
 *   last meaningful direction.
 * - rAF-throttled; a small delta deadzone avoids jitter from momentum scroll.
 *
 * @param threshold minimum scrollY before `'down'` can be reported (default 120)
 */
export function useScrollDirection(threshold = 120): 'up' | 'down' {
  const [direction, setDirection] = useState<'up' | 'down'>('up')
  const lastY = useRef(0)

  useEffect(() => {
    lastY.current = window.scrollY
    let ticking = false
    let rafId = 0

    const update = () => {
      ticking = false
      const y = window.scrollY
      const delta = y - lastY.current
      // Deadzone: ignore sub-pixel / tiny momentum wobble.
      if (Math.abs(delta) < 6) return
      // Only hide once we're meaningfully scrolled down from the top.
      setDirection(delta > 0 && y > threshold ? 'down' : 'up')
      lastY.current = y
    }

    const onScroll = () => {
      if (!ticking) {
        ticking = true
        rafId = window.requestAnimationFrame(update)
      }
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.cancelAnimationFrame(rafId)
    }
  }, [threshold])

  return direction
}
