'use client'

import { cn } from '@/lib/utils'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'

interface SplitViewLayoutProps {
  list: React.ReactNode
  detail?: React.ReactNode
  detailWidth?: string
  emptyDetail?: React.ReactNode
  detailOpen?: boolean
  onDetailClose?: () => void
  detailTitle?: string
  className?: string
}

export function SplitViewLayout({
  list,
  detail,
  detailWidth = 'w-[420px]',
  emptyDetail,
  detailOpen = false,
  onDetailClose,
  detailTitle,
  className,
}: SplitViewLayoutProps) {
  const hasDetail = !!detail

  return (
    <>
      {/* Desktop: side-by-side grid */}
      <div className={cn('hidden lg:grid gap-0', hasDetail ? `grid-cols-[1fr_420px]` : 'grid-cols-1', className)}>
        <div className="overflow-y-auto">{list}</div>
        {hasDetail ? (
          <div className="border-l overflow-y-auto" aria-live="polite">
            {detail}
          </div>
        ) : (
          emptyDetail && (
            <div className="border-l flex items-center justify-center text-muted-foreground">
              {emptyDetail}
            </div>
          )
        )}
      </div>

      {/* Mobile: list only, detail as sheet */}
      <div className="lg:hidden">
        {list}
        <ResponsiveSheet
          open={detailOpen}
          onOpenChange={(open) => { if (!open) onDetailClose?.() }}
          title={detailTitle ?? 'Detail'}
          context="split-view-detail"
        >
          {detail}
        </ResponsiveSheet>
      </div>
    </>
  )
}
