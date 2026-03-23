'use client'

import { cn } from '@/lib/utils'
import { Skeleton } from '@/components/ui/skeleton'

interface DataSurfaceProps<T> {
  items: T[]
  isLoading?: boolean
  isEmpty?: boolean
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

export function DataSurface<T>({
  items,
  isLoading = false,
  isEmpty = false,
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
      {/* Toolbar: filters, search, sort */}
      {toolbar && (
        <div className="sticky top-0 z-10 bg-background/95 backdrop-blur-sm pb-3">
          {toolbar}
        </div>
      )}

      {/* Loading */}
      {isLoading && (
        <>
          {/* Mobile: skeleton cards */}
          <div className="space-y-3 md:hidden">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="rounded-2xl border bg-card p-4 space-y-3">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
                <Skeleton className="h-3 w-2/3" />
              </div>
            ))}
          </div>
          {/* Desktop: skeleton rows */}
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

      {/* Empty */}
      {!isLoading && isEmpty && emptyState && (
        <div role="status">{emptyState}</div>
      )}

      {/* Content */}
      {!isLoading && !isEmpty && items.length > 0 && (
        <>
          {/* Mobile: cards */}
          <div className="space-y-3 md:hidden">
            {items.map((item, i) => renderCard(item, i))}
          </div>
          {/* Desktop: table */}
          <div className="hidden md:block">
            {renderTable()}
          </div>
        </>
      )}

      {/* Pagination */}
      {!isLoading && pagination && (
        <div className="flex justify-center pt-2">
          {pagination}
        </div>
      )}
    </div>
  )
}
