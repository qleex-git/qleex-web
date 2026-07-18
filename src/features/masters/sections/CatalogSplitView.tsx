'use client'

import { memo, useCallback, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { MasterCard } from '@/components/shared/MasterCard'
import type { MasterProfileSummary } from '@/types/api'

/**
 * Desktop split catalog (Airbnb / 2GIS pattern): a scrolling list column on the
 * left and a `position: sticky` map on the right, wired for hover-sync.
 *
 * Hover-sync uses two independent channels — transient mouse `hoveredId` and
 * sticky keyboard `focusedId`:
 *  - Hovering a list card sets `hoveredId`; focusing it sets `focusedId`. The map
 *    highlights `hoveredId ?? focusedId` (flows out through `renderMap`), and a
 *    card shows a ring if it is EITHER hovered or focused — so mousing over one
 *    card never strips a keyboard-focused card of its ring.
 *  - The map calls `onMasterHover(id)` when a pin is hovered / clicked → the
 *    card is highlighted AND scrolled into view.
 *
 * Only the two affected cards re-render on a hover change: each card is a
 * memoized `SplitCard` that only sees its own `isActive` boolean.
 *
 * This component is DESKTOP-ONLY — the parent decides when to mount it and
 * keeps the existing mobile grid↔map toggle untouched. The map itself stays
 * lazy: the parent passes it through `renderMap` (typically
 * `LazyCatalogMapView`), so this file never imports the map bundle.
 */
/** Initial card window + reveal step for the progressive list (perf: don't
 *  mount the entire result set at once — this is the default desktop layout). */
const INITIAL_VISIBLE = 24
const LOAD_MORE_STEP = 24

interface CatalogSplitViewProps {
  readonly masters: MasterProfileSummary[]
  /** Analytics click hook (same contract the grid uses). */
  readonly onMasterClick: (id: string, index: number) => void
  /**
   * Render-prop for the (lazy) map column. Receives the shared hover state so
   * the map can highlight the active pin and push pin-hover back to the list.
   */
  readonly renderMap: (args: {
    activeMasterId: string | null
    onMasterHover: (id: string | null) => void
  }) => React.ReactNode
  /** Global-index offset so click analytics stay aligned with the featured rail. */
  readonly indexOffset?: number
  /** Content placed above the list column (e.g. radius chips, tier notes). */
  readonly listHeader?: React.ReactNode
  /** Shown (full width, no columns) when `masters` is empty. */
  readonly emptyState?: React.ReactNode
}

interface SplitCardProps {
  readonly master: MasterProfileSummary
  readonly index: number
  readonly isActive: boolean
  /** Mouse hover channel (transient). */
  readonly onHover: (id: string | null) => void
  /** Keyboard focus channel (sticky until blur) — kept separate from hover so a
   *  mouse moving over another card doesn't clear a focused card's ring. */
  readonly onFocusChange: (id: string | null) => void
  readonly onClick: (id: string, index: number) => void
  readonly registerRef: (id: string, el: HTMLDivElement | null) => void
}

const SplitCard = memo(function SplitCard({
  master,
  index,
  isActive,
  onHover,
  onFocusChange,
  onClick,
  registerRef,
}: SplitCardProps) {
  return (
    // The card's internal <Link>/role="button" handles navigation; this wrapper
    // is only an analytics + hover-sync hook, so a div with role/tabIndex/keydown
    // is the correct semantic (a nested <button> would break HTML + hydration).
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div
      ref={(el) => registerRef(master.id, el)}
      data-testid={`split-card-${master.id}`}
      data-active={isActive || undefined}
      onClick={() => onClick(master.id, index)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onClick(master.id, index)
        }
      }}
      onMouseEnter={() => onHover(master.id)}
      onMouseLeave={() => onHover(null)}
      onFocus={() => onFocusChange(master.id)}
      onBlur={() => onFocusChange(null)}
      className={cn(
        'rounded-2xl transition-shadow duration-150',
        isActive && 'ring-2 ring-primary/40 ring-offset-2 ring-offset-transparent',
      )}
    >
      <MasterCard master={master} index={index} linkSource="search" />
    </div>
  )
})

export function CatalogSplitView({
  masters,
  onMasterClick,
  renderMap,
  indexOffset = 0,
  listHeader,
  emptyState,
}: CatalogSplitViewProps) {
  // Two independent channels: transient mouse HOVER and sticky keyboard FOCUS.
  // The map highlights `hoveredId ?? focusedId` (hover wins while it lasts); each
  // list card shows a ring if it is EITHER hovered or focused — so a mouse moving
  // over another card can't strip a keyboard-focused card of its focus ring.
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [focusedId, setFocusedId] = useState<string | null>(null)
  const activeMasterId = hoveredId ?? focusedId
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE)
  const [prevSignature, setPrevSignature] = useState('')
  const cardRefs = useRef<Map<string, HTMLDivElement | null>>(new Map())

  const registerRef = useCallback((id: string, el: HTMLDivElement | null) => {
    if (el) cardRefs.current.set(id, el)
    else cardRefs.current.delete(id)
  }, [])

  const handleHover = useCallback((id: string | null) => setHoveredId(id), [])
  const handleFocusChange = useCallback((id: string | null) => setFocusedId(id), [])

  // Map-originated hover / pin-click: drive the HOVER channel AND bring the card
  // into view so the two stay visually paired. `scrollIntoView` is guarded —
  // jsdom omits it and some engines during layout thrash can leave it undefined.
  const handleMapHover = useCallback((id: string | null) => {
    setHoveredId(id)
    if (id) {
      cardRefs.current.get(id)?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' })
    }
  }, [])

  // Progressive render window: the split list would otherwise mount EVERY result
  // (this is the default desktop layout), whereas the plain grid it replaced was
  // virtualized. Render an initial batch and reveal more on demand — the map
  // (owned by the parent) still gets ALL masters, so pin coverage is unaffected.
  const listSignature = `${masters.length}:${masters[0]?.id ?? ''}`
  if (prevSignature !== listSignature) {
    // Reset the window when the result set changes (new search / filter / city).
    // React's "storing information from previous renders" pattern (prev value in
    // state, adjusted during render) — https://react.dev/reference/react/useState.
    setPrevSignature(listSignature)
    setVisibleCount(INITIAL_VISIBLE)
  }
  const visibleMasters = masters.slice(0, visibleCount)
  const hasMore = masters.length > visibleCount

  if (masters.length === 0) {
    return <>{emptyState}</>
  }

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
      {/* ── Left: scrolling list ── */}
      <div className="min-w-0 flex-1 lg:basis-[57%]">
        {listHeader}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          {visibleMasters.map((master, i) => {
            const globalIdx = indexOffset + i
            return (
              <SplitCard
                key={master.id}
                master={master}
                index={globalIdx}
                isActive={master.id === hoveredId || master.id === focusedId}
                onHover={handleHover}
                onFocusChange={handleFocusChange}
                onClick={onMasterClick}
                registerRef={registerRef}
              />
            )
          })}
        </div>
        {hasMore && (
          <div className="mt-6 flex justify-center">
            <button
              type="button"
              data-testid="split-show-more"
              onClick={() => setVisibleCount((n) => n + LOAD_MORE_STEP)}
              className="rounded-full border border-border-rest bg-card px-6 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-tinted"
            >
              Показать ещё
            </button>
          </div>
        )}
      </div>

      {/* ── Right: sticky map ── */}
      <div className="hidden lg:block lg:basis-[43%] lg:shrink-0">
        <div
          className="sticky top-24 h-[calc(100dvh-7rem)] min-h-[520px] overflow-hidden rounded-2xl"
          data-testid="split-map-column"
        >
          {/* `handleMapHover` reads `cardRefs.current` only inside the event it
              runs from (pin hover/click), never during render — the rule can't
              see through the `renderMap` prop call, so this is a false positive. */}
          {/* eslint-disable-next-line react-hooks/refs */}
          {renderMap({ activeMasterId, onMasterHover: handleMapHover })}
        </div>
      </div>
    </div>
  )
}
