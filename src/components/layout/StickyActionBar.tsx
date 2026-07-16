'use client'

import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

interface StickyActionBarProps {
  children: React.ReactNode
  className?: string
}

export function StickyActionBar({ children, className }: StickyActionBarProps) {
  const barRef = useRef<HTMLDivElement>(null)
  // Spacer must match the fixed bar's ACTUAL height, not a hardcoded guess —
  // a taller CTA (size="lg", two-line content) would otherwise overlap the
  // last page content. 60px is only the pre-measure SSR fallback (py-3 ×2 +
  // a default-height button) so there's no layout jump before the observer runs.
  const [barH, setBarH] = useState(60)

  useEffect(() => {
    const el = barRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const update = () => setBarH(el.offsetHeight)
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  return (
    <>
      {/* Spacer: mirrors the fixed bar's measured height (mobile only). */}
      <div style={{ height: barH }} className="md:hidden" aria-hidden />

      {/* Mobile: fixed above BottomNav. Desktop: static block. */}
      <div
        ref={barRef}
        role="toolbar"
        aria-label="Actions"
        className={cn(
          'fixed bottom-[calc(var(--bottom-nav-h)+var(--sai-bottom))] left-0 right-0 z-20',
          'border-t bg-surface-base/95 backdrop-blur-sm px-4 py-3',
          'md:static md:border-t-0 md:bg-transparent md:backdrop-blur-none md:px-0 md:py-0 md:mt-4',
          // Desktop: remove toolbar semantics via CSS (role stays for a11y tree but visually static)
          className,
        )}
      >
        {children}
      </div>
    </>
  )
}
