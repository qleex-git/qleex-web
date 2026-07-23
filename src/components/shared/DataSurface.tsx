'use client'

import { cn } from '@/lib/utils'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Loader2 } from 'lucide-react'

interface DataSurfaceProps<T> {
  items: T[]
  isLoading?: boolean
  emptyState?: React.ReactNode
  errorState?: React.ReactNode
  toolbar?: React.ReactNode
  density?: 'comfortable' | 'compact'
  renderCard: (item: T, index: number) => React.ReactNode
  renderTable: () => React.ReactNode
  pagination?: React.ReactNode
  ariaLabel?: string
  className?: string
}

/**
 * Canonical data-list surface for admin/support queues.
 *
 * State priority: Error > Loading (empty) > Stale refetch > Empty > Content
 * Owns: loading/empty/error, dual render (cards/table), toolbar sticky, pagination, density.
 * Does NOT own: filter state, item selection, navigation, row data shape.
 */
export function DataSurface<T>({
  items,
  isLoading = false,
  emptyState,
  errorState,
  toolbar,
  density = 'comfortable',
  renderCard,
  renderTable,
  pagination,
  ariaLabel = 'Data',
  className,
}: DataSurfaceProps<T>) {
  const isCompact = density === 'compact'
  const isEmpty = items.length === 0
  const isStaleRefetch = isLoading && !isEmpty

  // State priority: Error > Loading (empty) > Stale refetch > Empty > Content
  if (errorState) {
    return (
      <div role="region" aria-label={ariaLabel} className={className}>
        {toolbar}
        {errorState}
      </div>
    )
  }

  return (
    <div
      role="region"
      aria-label={ariaLabel}
      aria-busy={isLoading}
      className={cn(isCompact ? 'space-y-3' : 'space-y-4', className)}
    >
      {toolbar && (
        <div className="sticky top-0 z-10 bg-surface-base/95 backdrop-blur-sm pb-3">
          {toolbar}
        </div>
      )}

      {/* Loading (empty list) → skeletons */}
      {isLoading && isEmpty && (
        <>
          <div className="space-y-3 md:hidden">
            {Array.from({ length: 5 }).map((_, i) => (
              <Card key={i} variant="flat" padding="sm" className="space-y-3">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
                <Skeleton className="h-3 w-2/3" />
              </Card>
            ))}
          </div>
          <div className="hidden md:block">
            <div className="rounded-2xl border overflow-hidden">
              <div className="divide-y">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className={cn('flex items-center gap-4', isCompact ? 'px-3 py-2' : 'px-4 py-3')}>
                    <Skeleton className="h-4 w-1/4" />
                    <Skeleton className="h-4 w-1/6" />
                    <Skeleton className="h-4 w-1/5" />
                    <Skeleton className="h-4 w-1/6" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      {/* Empty (not loading) */}
      {!isLoading && isEmpty && emptyState && (
        <div role="status">{emptyState}</div>
      )}

      {/* Content (with optional stale refetch overlay) */}
      {!isEmpty && (
        <div className="relative">
          {isStaleRefetch && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-surface-base/50 rounded-2xl">
              <Loader2 className="h-5 w-5 animate-spin text-text-muted" />
            </div>
          )}
          <div className={cn(isStaleRefetch && 'opacity-50 pointer-events-none')}>
            <div className="space-y-3 md:hidden">
              {items.map((item, i) => renderCard(item, i))}
            </div>
            <div className="hidden md:block overflow-x-auto">
              {renderTable()}
            </div>
          </div>
        </div>
      )}

      {!isLoading && pagination && (
        <div className="flex justify-center pt-2">
          {pagination}
        </div>
      )}
    </div>
  )
}
