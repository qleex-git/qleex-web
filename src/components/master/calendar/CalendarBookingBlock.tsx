'use client'

import { useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { useDraggable } from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover'
import {
  STATUS_STYLES, formatBlockTime, blockLeftPercent, blockWidthPercent,
  resolveBadges, maxBadgesForHeight, NON_DRAGGABLE_STATUSES,
  computeResizedMinutes, MIN_BLOCK_HEIGHT_PX,
  type CalendarBlock, type Badge, type BookingStatus,
} from './calendar-utils'
import {
  ShieldAlert, MessageCircle, CreditCard, Repeat, ClipboardList,
  CircleCheck, AlertTriangle, User, Sparkles, Star, Timer, Footprints,
} from 'lucide-react'

const STATUS_DOT: Record<BookingStatus, string> = {
  PENDING: 'bg-amber-500',
  CONFIRMED: 'bg-emerald-500',
  CLIENT_ARRIVED: 'bg-primary',
  COMPLETED: 'bg-text-muted',
  CANCELLED: 'bg-red-400',
  NO_SHOW: 'bg-text-muted',
}

/* ── Component ─────────────────────────────────────────────────────── */

interface CalendarBookingBlockProps {
  block: CalendarBlock
  topPx: number
  heightPx: number
  onSelect: (block: CalendarBlock) => void
  isDraggable?: boolean
  /** Column ID for drag data (salonMasterId or '__unassigned__') */
  dragColumnId?: string
  /**
   * touch-action for the draggable element. Salon (wide-screen, multi-column)
   * defaults to 'none'. The solo day view is mobile-primary, where 'none' would
   * dead-lock vertical scroll that begins on a block — 'pan-y' lets the browser
   * pan until the 250ms long-press activates the drag instead.
   */
  dragTouchAction?: 'none' | 'pan-y'
  /** T0.7 — in-grid resize: when provided + the booking is movable, a bottom drag-handle
   *  resizes duration and calls this with the snapped new minutes (start unchanged). */
  onResize?: (blockId: string, newDurationMinutes: number) => void
}

export function CalendarBookingBlock({ block, topPx, heightPx, onSelect, isDraggable = false, dragColumnId, dragTouchAction = 'none', onResize }: CalendarBookingBlockProps) {
  const canDrag = isDraggable && !NON_DRAGGABLE_STATUSES.includes(block.status)

  // T0.7 — bottom-edge resize handle. A local px delta drives a live height; on release the
  // snapped new duration is committed via onResize. The handle stops pointer/click propagation
  // so it never starts the @dnd-kit move drag or opens the detail sheet.
  const [resizeDeltaPx, setResizeDeltaPx] = useState<number | null>(null)
  const resizeStartY = useRef(0)
  // Only on blocks tall enough that the 8px bottom handle doesn't hijack taps on the body (micro/tiny blocks).
  const canResize = !!onResize && canDrag && heightPx >= 40

  function onResizeDown(e: React.PointerEvent) {
    e.stopPropagation()
    e.preventDefault()
    resizeStartY.current = e.clientY
    setResizeDeltaPx(0)
    ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
  }
  function onResizeMove(e: React.PointerEvent) {
    if (resizeDeltaPx === null) return
    setResizeDeltaPx(Math.max(e.clientY - resizeStartY.current, MIN_BLOCK_HEIGHT_PX - heightPx))
  }
  function onResizeUp(e: React.PointerEvent) {
    // Always swallow the handle's own pointerup so a ghost up (e.g. after pointercancel set the
    // delta to null) can't bubble to the @dnd-kit draggable / detail-sheet opener.
    e.stopPropagation()
    if (resizeDeltaPx === null) return
    const delta = resizeDeltaPx
    setResizeDeltaPx(null)
    ;(e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId)
    // A tap (no real drag past the touch tolerance) must not resize — otherwise an off-grid
    // duration (e.g. 40 min) would be silently snapped (→45) on a mere tap, mutating the booking.
    if (Math.abs(delta) < 4) return
    const newMinutes = computeResizedMinutes(durationMin, delta, heightPx / durationMin)
    if (newMinutes !== durationMin) onResize?.(block.id, newMinutes)
  }

  function onResizeCancel() {
    // pointercancel (interrupted/multi-touch) — drop the live delta so the block doesn't stay
    // visually stretched until the next refetch.
    setResizeDeltaPx(null)
  }

  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: block.id,
    data: {
      blockId: block.id,
      startsAt: block.startsAt,
      endsAt: block.endsAt,
      columnId: dragColumnId,
    },
    disabled: !canDrag,
  })
  const style = STATUS_STYLES[block.status]
  const left = blockLeftPercent(block.column, block.totalColumns)
  const width = blockWidthPercent(block.totalColumns)

  const timeStr = formatBlockTime(block.startsAt)
  const endStr = formatBlockTime(block.endsAt)
  const durationMin = Math.round((block.endsAt.getTime() - block.startsAt.getTime()) / 60_000)

  // Adaptive content tiers by height
  const tier = heightPx >= 72 ? 'full' : heightPx >= 48 ? 'medium' : heightPx >= 28 ? 'compact' : 'micro'

  // Badges
  const maxBadges = maxBadgesForHeight(heightPx)
  const allBadges = maxBadges > 0 ? resolveBadges(block) : []
  const visibleBadges = allBadges.slice(0, maxBadges)
  const overflowCount = allBadges.length - visibleBadges.length

  const dragStyle = transform ? { transform: CSS.Translate.toString(transform) } : undefined

  return (
    <button
      ref={canDrag ? setNodeRef : undefined}
      {...(canDrag ? { ...listeners, ...attributes } : {})}
      onClick={() => { if (!isDragging) onSelect(block) }}
      className={cn(
        'absolute rounded-lg border-l-[3px] px-2 text-left transition-all overflow-hidden cursor-pointer z-10 group',
        'hover:shadow-md hover:brightness-[0.97] active:scale-[0.99]',
        style.border, style.bg, style.extra,
        block.isOverdue && 'ring-2 ring-state-error/40',
        isDragging && 'opacity-30',
        canDrag && (dragTouchAction === 'pan-y' ? 'touch-pan-y' : 'touch-none'),
      )}
      style={{
        top: `${topPx}px`,
        height: `${heightPx + (resizeDeltaPx ?? 0)}px`,
        left: `${left}%`,
        width: `${width}%`,
        ...dragStyle,
      }}
      title={`${block.serviceTitle} ${timeStr}–${endStr}${block.clientName ? ` · ${block.clientName}` : ''}${block.price != null ? ` · ${block.price} ₽` : ''}`}
    >
      {tier === 'full' && (
        /* ── Full: service + client + time + price + status ── */
        <div className="flex h-full flex-col justify-between py-1 gap-0 min-w-0">
          <div className="min-w-0 space-y-px">
            <div className="flex items-start justify-between gap-1">
              <p className="text-[11px] font-bold leading-tight truncate text-foreground flex-1">
                {block.serviceTitle}
              </p>
              {block.price != null && (
                <span className="shrink-0 text-[10px] font-bold text-foreground/70">
                  {block.price.toLocaleString('ru-RU')} ₽
                </span>
              )}
            </div>
            {block.clientName && (
              <div className="flex items-center gap-1 min-w-0">
                {block.clientSegment === 'NEW' ? (
                  <Sparkles size={9} className="shrink-0 text-blue-500" />
                ) : block.clientSegment === 'LOYAL' ? (
                  <Star size={9} className="shrink-0 text-amber-500 fill-amber-500" />
                ) : (
                  <User size={9} className="shrink-0 text-foreground/40" />
                )}
                <p className="text-[10px] leading-tight truncate text-foreground/60 font-medium">
                  {block.clientName}
                </p>
              </div>
            )}
          </div>
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', STATUS_DOT[block.status], block.status === 'CLIENT_ARRIVED' && 'animate-pulse')} />
              {block.status === 'CLIENT_ARRIVED' && block.elapsedMinutes != null ? (
                <span className={cn('text-[11px] font-medium truncate flex items-center gap-0.5', block.isOverdue ? 'text-state-error' : 'text-primary')}>
                  <Timer size={9} className="shrink-0" />
                  {block.elapsedMinutes} мин
                  {block.isOverdue && ' · просрочено'}
                </span>
              ) : (
                <span className="text-[11px] text-foreground/45 font-medium truncate">
                  {timeStr}–{endStr} · {durationMin} мин
                </span>
              )}
            </div>
            {visibleBadges.length > 0 && (
              <div className="flex items-center gap-0.5 shrink-0" data-testid="badge-strip">
                {visibleBadges.map(badge => (
                  <BadgeIcon key={badge.key} badge={badge} chatCount={block.unreadChatCount} />
                ))}
                {overflowCount > 0 && (
                  <span className="text-[8px] font-semibold text-foreground/40">+{overflowCount}</span>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {tier === 'medium' && (
        /* ── Medium: service + client + time ── */
        <div className="flex h-full flex-col justify-between py-0.5 gap-0 min-w-0">
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-1">
              <p className="text-[11px] font-bold leading-tight truncate text-foreground flex-1">
                {block.serviceTitle}
              </p>
              {block.price != null && (
                <span className="shrink-0 text-[10px] font-bold text-foreground/60">
                  {block.price.toLocaleString('ru-RU')} ₽
                </span>
              )}
            </div>
            {block.clientName && (
              <p className="text-[10px] leading-tight truncate text-foreground/55 mt-px">
                {block.clientName}
              </p>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', STATUS_DOT[block.status])} />
            <span className="text-[11px] text-foreground/45 font-medium">
              {timeStr}–{endStr}
            </span>
            {visibleBadges.length > 0 && (
              <div className="flex items-center gap-0.5 ml-auto" data-testid="badge-strip">
                {visibleBadges.map(badge => (
                  <BadgeIcon key={badge.key} badge={badge} chatCount={block.unreadChatCount} />
                ))}
                {overflowCount > 0 && (
                  <span className="text-[8px] font-semibold text-foreground/40">+{overflowCount}</span>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {tier === 'compact' && (
        /* ── Compact: service + time on one line ── */
        <div className="flex h-full items-center gap-1.5 min-w-0 py-0.5">
          <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', STATUS_DOT[block.status])} />
          <p className="text-[10px] font-semibold leading-tight truncate text-foreground flex-1">
            {block.serviceTitle}
          </p>
          {visibleBadges.length > 0 && (
            <div className="flex items-center gap-0.5 shrink-0" data-testid="badge-strip">
              {visibleBadges.map(badge => (
                <BadgeIcon key={badge.key} badge={badge} chatCount={block.unreadChatCount} />
              ))}
              {overflowCount > 0 && (
                <span className="text-[8px] font-semibold text-foreground/40">+{overflowCount}</span>
              )}
            </div>
          )}
          <span className="shrink-0 text-[11px] text-foreground/50 font-medium">
            {timeStr}
          </span>
        </div>
      )}

      {tier === 'micro' && (
        /* ── Micro: just time ── */
        <div className="flex h-full items-center min-w-0">
          <span className={cn('h-1.5 w-1.5 rounded-full shrink-0 mr-1', STATUS_DOT[block.status])} />
          <p className="text-[11px] font-medium leading-tight truncate text-foreground/60">
            {timeStr}
          </p>
        </div>
      )}

      {canResize && (
        /* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/click-events-have-key-events */
        <div
          role="separator"
          aria-orientation="horizontal"
          aria-label="Изменить длительность"
          onPointerDown={onResizeDown}
          onPointerMove={onResizeMove}
          onPointerUp={onResizeUp}
          onPointerCancel={onResizeCancel}
          onClick={(e) => e.stopPropagation()}
          className="absolute inset-x-0 bottom-0 z-20 h-2 cursor-ns-resize touch-none"
        >
          <span className="pointer-events-none absolute inset-x-0 bottom-[2px] mx-auto h-0.5 w-6 rounded-full bg-foreground/25" />
        </div>
      )}
    </button>
  )
}

/* ── Badge icon ────────────────────────────────────────────────────── */

function BadgeIcon({ badge, chatCount }: { badge: Badge; chatCount?: number }) {
  const size = 11
  switch (badge.key) {
    case 'risk-high':
      return <ShieldAlert size={size} className="text-state-error shrink-0" />
    case 'risk-medium':
      return <ShieldAlert size={size} className="text-amber-500 shrink-0" />
    case 'payment-failed':
      return <CreditCard size={size} className="text-state-error shrink-0" />
    case 'payment-pending':
      return <CreditCard size={size} className="text-amber-500 shrink-0" />
    case 'payment-ok':
      return <CircleCheck size={size} className="text-emerald-500 shrink-0" />
    case 'chat':
      return (
        <span className="relative shrink-0">
          <MessageCircle size={size} className="text-blue-500" />
          {(chatCount ?? 0) > 0 && (
            <span className="absolute -top-1 -right-1.5 flex h-3 min-w-3 items-center justify-center rounded-full bg-state-error px-0.5 text-[7px] font-bold text-white leading-none">
              {chatCount! > 9 ? '9+' : chatCount}
            </span>
          )}
        </span>
      )
    case 'intake':
      return <ClipboardList size={size} className="text-amber-500 shrink-0" />
    case 'recurring':
      return <Repeat size={size} className="text-primary/60 shrink-0" />
    case 'walk-in':
      return <Footprints size={size} className="text-foreground/45 shrink-0" aria-label="Запись вживую" />
    case 'alert':
      return <AlertTriangle size={size} className="text-amber-500 shrink-0" />
    default:
      return null
  }
}

/* ── Overflow badge ────────────────────────────────────────────────── */

export function CalendarOverflowBadge({
  hiddenBlocks,
  topPx,
  onSelect,
}: {
  hiddenBlocks: CalendarBlock[]
  topPx: number
  onSelect: (block: CalendarBlock) => void
}) {
  const [open, setOpen] = useState(false)
  if (hiddenBlocks.length === 0) return null
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`Показать ещё ${hiddenBlocks.length} перекрывающихся записей`}
          aria-expanded={open}
          className="absolute right-1 z-20 rounded-md bg-surface-tinted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground transition-colors hover:bg-border-rest focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
          style={{ top: `${topPx}px` }}
        >
          +{hiddenBlocks.length}
        </button>
      </PopoverTrigger>
      <PopoverContent side="left" align="start" sideOffset={4} className="w-56 p-1">
        <p className="px-2 py-1 text-[11px] font-medium text-muted-foreground">Ещё записи</p>
        <div className="max-h-64 space-y-0.5 overflow-y-auto">
          {hiddenBlocks.map((block) => (
            <button
              key={block.id}
              type="button"
              onClick={() => { onSelect(block); setOpen(false) }}
              className="w-full rounded-lg px-2 py-1.5 text-left text-[12px] transition-colors hover:bg-surface-tinted focus:outline-none focus-visible:bg-surface-tinted"
            >
              <span className="font-medium text-foreground">{formatBlockTime(block.startsAt)}</span>{' '}
              <span className="text-muted-foreground">{block.clientName ?? block.serviceTitle}</span>
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}
