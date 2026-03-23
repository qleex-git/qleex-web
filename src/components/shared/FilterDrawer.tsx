'use client'

import { useState, useCallback } from 'react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import { SlidersHorizontal } from 'lucide-react'

interface FilterDrawerProps {
  activeCount?: number
  onApply?: () => void
  onReset?: () => void
  children: React.ReactNode
  className?: string
}

export function FilterDrawer({
  activeCount = 0,
  onApply,
  onReset,
  children,
  className,
}: FilterDrawerProps) {
  const [isOpen, setIsOpen] = useState(false)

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
      {/* Desktop: render children inline */}
      <div className={cn('hidden md:flex items-center gap-3 flex-wrap', className)}>
        {children}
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

            <div className="flex gap-2 pt-2">
              <Button variant="outline" className="flex-1" onClick={handleReset}>
                Сбросить
              </Button>
              <Button className="flex-1" onClick={handleApply}>
                Применить
              </Button>
            </div>
          </div>
        </ResponsiveSheet>
      </div>
    </>
  )
}
