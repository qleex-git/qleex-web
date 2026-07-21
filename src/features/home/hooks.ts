'use client'

import { useState, useEffect, useRef } from 'react'

export function useScrollY(): number {
  const [scrollY, setScrollY] = useState(0)

  useEffect(() => {
    const onScroll = () => setScrollY(window.scrollY)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return scrollY
}

/**
 * Latching "the visitor is getting close to this node" signal, used to defer a
 * section's DATA FETCH (not just its animation) until it is worth paying for.
 *
 * Differs from {@link useScrollReveal} on the two axes that matter for fetching:
 *  - `rootMargin` fires it AHEAD of the viewport, so the request has time to land
 *    before the section is on screen; `threshold: 0` means any sliver counts.
 *  - it latches and disconnects, so a scroll up/down cannot re-trigger a fetch.
 *
 * SSR/no-IO safety: `visible` starts false and only ever moves to true, so the
 * server and the first client render agree.
 */
export function useNearViewport(rootMargin = '600px'): {
  ref: React.RefObject<HTMLDivElement | null>
  visible: boolean
} {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setVisible(true)
          observer.disconnect()
        }
      },
      { threshold: 0, rootMargin },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [rootMargin])

  return { ref, visible }
}

export function useScrollReveal(): { ref: React.RefObject<HTMLDivElement | null>; visible: boolean } {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new IntersectionObserver(
      // Wave 11a — IntersectionObserver fires with one entry per target.
      ([entry]) => {
        if (entry!.isIntersecting) {
          setVisible(true)
          observer.disconnect()
        }
      },
      { threshold: 0.15 },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return { ref, visible }
}
