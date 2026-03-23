'use client'

import { useState, useCallback } from 'react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import { SlidersHorizontal } from 'lucide-react'

interface FilterDrawerProps {
  activeCount?: number
  mode?: 'instant' | 'draft'
  onApply?: () => void
  onReset?: () => void
  children: React.ReactNode
  className?: string
}

/**
 * Desktop: render children inline. Mobile: trigger button → sheet.
 *
 * mode="instant" (default): Apply/Reset hidden. Filters take effect immediately.
 * mode="draft": Apply/Reset shown. Filters committed only on Apply.
 *
 * Does NOT own filter state or URL sync — page responsibility.
 */
export function FilterDrawer({
  activeCount = 0,
  mode = 'instant',
  onApply,
  onReset,
  children,
  className,
}: FilterDrawerProps) {
  const [isOpen, setIsOpen] = useState(false)
  const isDraft = mode === 'draft'

  const handleApply = useCallback(() => {
    onApply?.()
    setIsOpen(false)
  }, [onApply])

  const handleReset = useCallback(() => {
    onReset?.()
    setIsOpen(false)
  }, [onReset])

  return (
    <>
      {/* Desktop: inline */}
      <div role="group" aria-label="Фильтры" className={cn('hidden md:flex items-center gap-3 flex-wrap', className)}>
        {children}
        {isDraft && (
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={handleReset}>Сбросить</Button>
            <Button size="sm" onClick={handleApply}>Применить</Button>
          </div>
        )}
      </div>

      {/* Mobile: trigger + sheet */}
      <div className="md:hidden">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setIsOpen(true)}
          className="gap-1.5"
        >
          <SlidersHorizontal className="h-4 w-4" />
          Фильтры
          {activeCount > 0 && (
            <span className="ml-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[10px] font-medium text-primary-foreground">
              {activeCount}
            </span>
          )}
        </Button>

        <ResponsiveSheet
          open={isOpen}
          onOpenChange={setIsOpen}
          title="Фильтры"
          context="filter-drawer"
        >
          <div className="space-y-4 px-1">
            {children}

            {isDraft && (
              <div className="flex gap-2 pt-2">
                <Button variant="outline" className="flex-1" onClick={handleReset}>
                  Сбросить
                </Button>
                <Button className="flex-1" onClick={handleApply}>
                  Применить
                </Button>
              </div>
            )}
          </div>
        </ResponsiveSheet>
      </div>
    </>
  )
}
