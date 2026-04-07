'use client'

import { cn } from '@/lib/utils'
import { useDraggable } from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'
import {
  STATUS_STYLES, formatBlockTime, blockLeftPercent, blockWidthPercent,
  resolveBadges, maxBadgesForHeight, NON_DRAGGABLE_STATUSES,
  type CalendarBlock, type Badge,
} from './calendar-utils'
import {
  ShieldAlert, MessageCircle, CreditCard, Repeat, ClipboardList,
  CircleCheck, AlertTriangle,
} from 'lucide-react'

interface CalendarBookingBlockProps {
  block: CalendarBlock
  topPx: number
  heightPx: number
  onSelect: (block: CalendarBlock) => void
  isDraggable?: boolean
  /** Column ID for drag data (salonMasterId or '__unassigned__') */
  dragColumnId?: string
}

export function CalendarBookingBlock({ block, topPx, heightPx, onSelect, isDraggable = false, dragColumnId }: CalendarBookingBlockProps) {
  const canDrag = isDraggable && !NON_DRAGGABLE_STATUSES.includes(block.status)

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

  // Adaptive content by height
  const showClient = heightPx >= 48
  const showTitle = heightPx >= 28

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
        'absolute rounded-lg border-l-4 px-2 py-1 text-left transition-transform overflow-hidden cursor-pointer z-10',
        'hover:brightness-95 active:scale-[0.98]',
        style.border, style.bg, style.extra,
        isDragging && 'opacity-30',
        canDrag && 'touch-none',
      )}
      style={{
        top: `${topPx}px`,
        height: `${heightPx}px`,
        left: `${left}%`,
        width: `${width}%`,
        ...dragStyle,
      }}
      title={`${block.serviceTitle} ${timeStr}–${endStr}${block.clientName ? ` · ${block.clientName}` : ''}`}
    >
      {showTitle ? (
        <div className="flex flex-col gap-0 min-w-0">
          <p className="text-[11px] font-semibold leading-tight truncate text-foreground">
            {block.serviceTitle}
          </p>
          {showClient && block.clientName && (
            <p className="text-[10px] leading-tight truncate text-foreground/60">
              {block.clientName}
            </p>
          )}
          <p className="text-[10px] leading-tight text-foreground/50">
            {timeStr}–{endStr}
          </p>
        </div>
      ) : (
        <p className="text-[10px] font-medium leading-tight truncate text-foreground/70">
          {timeStr}
        </p>
      )}

      {/* Badge strip */}
      {visibleBadges.length > 0 && (
        <div className="flex items-center gap-1 mt-0.5" data-testid="badge-strip">
          {visibleBadges.map(badge => (
            <BadgeIcon key={badge.key} badge={badge} chatCount={block.unreadChatCount} />
          ))}
          {overflowCount > 0 && (
            <span className="text-[9px] font-semibold text-foreground/50">+{overflowCount}</span>
          )}
        </div>
      )}
    </button>
  )
}

function BadgeIcon({ badge, chatCount }: { badge: Badge; chatCount?: number }) {
  const size = 12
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
    case 'alert':
      return <AlertTriangle size={size} className="text-amber-500 shrink-0" />
    default:
      return null
  }
}

// Badge for overflow clusters (>4 simultaneous bookings)
export function CalendarOverflowBadge({ count, topPx }: { count: number; topPx: number }) {
  return (
    <div
      className="absolute right-1 z-20 rounded-md bg-surface-tinted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground"
      style={{ top: `${topPx}px` }}
    >
      +{count}
    </div>
  )
}
