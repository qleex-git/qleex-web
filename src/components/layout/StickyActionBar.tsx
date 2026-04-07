'use client'

import { cn } from '@/lib/utils'

interface StickyActionBarProps {
  children: React.ReactNode
  className?: string
}

export function StickyActionBar({ children, className }: StickyActionBarProps) {
  return (
    <>
      {/* Spacer: exact match for bar height (py-3 × 2 = 24px + button h-9 = 36px = 60px) */}
      <div className="h-[60px] md:hidden" aria-hidden />

      {/* Mobile: fixed above BottomNav. Desktop: static block. */}
      <div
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
