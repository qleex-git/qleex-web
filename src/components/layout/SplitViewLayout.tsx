'use client'

import { useEffect, useRef } from 'react'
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
 * Owns: grid split, mobile sheet, empty placeholder, Escape-to-close, focus-to-detail.
 * Does NOT own: selected item state (page manages via URL ?selected=),
 * route sync, list scroll preservation, focus restore target (parent via onDetailClose).
 */
export function SplitViewLayout({
  list,
  detail,
  detailWidthPx = 420,
  emptyDetail,
  onSelect,
  detailOpen = false,
  onDetailClose,
  detailTitle,
  className,
}: SplitViewLayoutProps) {
  const hasDetail = !!detail
  const detailRef = useRef<HTMLDivElement>(null)

  // Focus detail panel when selection appears
  useEffect(() => {
    if (hasDetail) {
      setTimeout(() => detailRef.current?.focus(), 0)
    }
  }, [hasDetail])

  // Scoped Escape handler on the container
  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Escape' && hasDetail) {
      e.stopPropagation()
      onSelect?.(null)
      onDetailClose?.()
    }
  }

  return (
    <>
      {/* Desktop: side-by-side */}
      {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions */}
      <div
        className={cn('hidden lg:grid gap-0', className)}
        style={{ gridTemplateColumns: hasDetail ? `1fr ${detailWidthPx}px` : '1fr' }}
        onKeyDown={handleKeyDown}
      >
        <div className="overflow-y-auto">{list}</div>
        {hasDetail ? (
          <div
            ref={detailRef}
            tabIndex={-1}
            className="border-l overflow-y-auto outline-none"
            aria-live="polite"
          >
            {detail}
          </div>
        ) : (
          emptyDetail && (
            <div className="border-l flex items-center justify-center text-text-muted">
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
