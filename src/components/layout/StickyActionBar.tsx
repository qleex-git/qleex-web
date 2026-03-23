'use client'

import { cn } from '@/lib/utils'

interface StickyActionBarProps {
  children: React.ReactNode
  className?: string
}

export function StickyActionBar({ children, className }: StickyActionBarProps) {
  return (
    <>
      {/* Spacer to prevent content overlap on mobile */}
      <div className="h-[calc(var(--tap)+2rem)] md:hidden" aria-hidden />

      <div
        role="toolbar"
        aria-label="Actions"
        className={cn(
          // Mobile: fixed bottom, above BottomNav
          'fixed bottom-[calc(var(--bottom-nav-h)+var(--sai-bottom))] left-0 right-0 z-20',
          'border-t bg-background/95 backdrop-blur-sm px-4 py-3',
          // Desktop: static
          'md:static md:border-t-0 md:bg-transparent md:backdrop-blur-none md:px-0 md:py-0 md:mt-4',
          className,
        )}
      >
        {children}
      </div>
    </>
  )
}
