'use client'

import { cn } from '@/lib/utils'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'

interface SplitViewLayoutProps {
  list: React.ReactNode
  detail?: React.ReactNode
  detailWidthPx?: number
  emptyDetail?: React.ReactNode
  selectedId?: string | null
  onSelect?: (id: string | null) => void
  detailOpen?: boolean
  onDetailClose?: () => void
  detailTitle?: string
  className?: string
}

/**
 * Desktop (lg+): side-by-side grid. Mobile: list + detail sheet.
 *
 * Owns: grid split, mobile sheet, empty placeholder.
 * Does NOT own: selected item state (page manages via URL ?selected=),
 * route sync, list scroll preservation.
 *
 * selectedId + onSelect are state-contract props — SplitView does not
 * manage selection, but the page wires them for list aria-selected and
 * clear-on-filter logic.
 */
export function SplitViewLayout({
  list,
  detail,
  detailWidthPx = 420,
  emptyDetail,
  detailOpen = false,
  onDetailClose,
  detailTitle,
  className,
}: SplitViewLayoutProps) {
  const hasDetail = !!detail

  return (
    <>
      {/* Desktop: side-by-side */}
      <div
        className={cn('hidden lg:grid gap-0', className)}
        style={{ gridTemplateColumns: hasDetail ? `1fr ${detailWidthPx}px` : '1fr' }}
      >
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

      {/* Mobile: list + detail in sheet */}
      <div className="lg:hidden">
        {list}
        <ResponsiveSheet
          open={detailOpen}
          onOpenChange={(open) => { if (!open) onDetailClose?.() }}
          title={detailTitle ?? ''}
          context="split-view-detail"
        >
          {detail}
        </ResponsiveSheet>
      </div>
    </>
  )
}
