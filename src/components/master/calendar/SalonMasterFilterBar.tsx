'use client'

// F101: migrated to `next/image` (prod hosts in next.config.ts remotePatterns).

import Image from 'next/image'
import { cn } from '@/lib/utils'
import { Users, Inbox } from 'lucide-react'

interface FilterMaster {
  id: string
  displayName: string
  avatarUrl: string | null
  bookingCount: number
}

interface SalonMasterFilterBarProps {
  masters: FilterMaster[]
  hasUnassigned: boolean
  unassignedCount: number
  selectedIds: Set<string> | null // null = all
  onSelectionChange: (ids: Set<string> | null) => void
}

const UNASSIGNED_KEY = '__unassigned__'

export function SalonMasterFilterBar({
  masters,
  hasUnassigned,
  unassignedCount,
  selectedIds,
  onSelectionChange,
}: SalonMasterFilterBarProps) {
  const allKeys = [
    ...(hasUnassigned ? [UNASSIGNED_KEY] : []),
    ...masters.map((m) => m.id),
  ]
  const isAllSelected = selectedIds === null
  const selectedCount = isAllSelected ? allKeys.length : selectedIds.size

  function toggleAll() {
    onSelectionChange(null)
  }

  function toggleId(id: string) {
    if (isAllSelected) {
      // Switch from all to all-except-this
      const next = new Set(allKeys.filter((k) => k !== id))
      if (next.size === 0) return // min-1
      onSelectionChange(next)
    } else if (selectedIds.has(id)) {
      // Deselect
      if (selectedIds.size <= 1) return // min-1
      const next = new Set(selectedIds)
      next.delete(id)
      onSelectionChange(next)
    } else {
      // Select
      const next = new Set(selectedIds)
      next.add(id)
      // If all selected, switch back to null
      if (next.size === allKeys.length) {
        onSelectionChange(null)
      } else {
        onSelectionChange(next)
      }
    }
  }

  function isActive(id: string) {
    return isAllSelected || selectedIds.has(id)
  }

  return (
    // M8 — these chips are CONTROLS, not decoration: a horizontal scroller pushes
    // masters past the right edge with no affordance, so a salon with six masters
    // silently loses half of its filters on a phone. Wrap instead.
    <div className="flex flex-wrap items-center gap-2 px-1 pb-2 pt-1">
      {/* "Все" chip */}
      <button
        type="button"
        onClick={toggleAll}
        className={cn(
          'flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors',
          isAllSelected
            ? 'bg-primary text-white'
            : 'bg-surface-tinted text-foreground hover:bg-surface-tinted/80',
        )}
      >
        <Users size={14} />
        <span>Все</span>
      </button>

      {/* Unassigned chip */}
      {hasUnassigned && (
        <button
          type="button"
          onClick={() => toggleId(UNASSIGNED_KEY)}
          className={cn(
            'flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors',
            isActive(UNASSIGNED_KEY)
              ? 'bg-amber-700 text-white dark:bg-amber-600'
              : 'bg-amber-50 text-amber-700 hover:bg-amber-100 dark:bg-amber-500/15 dark:text-amber-300 dark:hover:bg-amber-500/25',
          )}
        >
          <Inbox size={14} />
          <span>Нераспределённые</span>
          {unassignedCount > 0 && (
            <span className="ml-0.5 rounded-full bg-white/20 px-1.5 text-2xs">{unassignedCount}</span>
          )}
        </button>
      )}

      {/* Per-master chips */}
      {masters.map((m) => (
        <button
          key={m.id}
          type="button"
          onClick={() => toggleId(m.id)}
          className={cn(
            'flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors',
            isActive(m.id)
              ? 'bg-primary text-white'
              : 'bg-surface-tinted text-foreground hover:bg-surface-tinted/80',
          )}
        >
          {m.avatarUrl ? (
            <Image
              src={m.avatarUrl}
              alt=""
              width={16}
              height={16}
              className="h-4 w-4 rounded-full object-cover"
            />
          ) : (
            <div className="flex h-4 w-4 items-center justify-center rounded-full bg-white/20 text-2xs font-bold">
              {m.displayName.charAt(0)}
            </div>
          )}
          <span>{m.displayName.split(' ')[0]}</span>
          {m.bookingCount > 0 && (
            <span className="ml-0.5 text-2xs opacity-70">({m.bookingCount})</span>
          )}
        </button>
      ))}

      {/* Active count when filtered */}
      {!isAllSelected && (
        <span className="shrink-0 text-xs text-muted-foreground">
          {selectedCount} из {allKeys.length}
        </span>
      )}
    </div>
  )
}

export { UNASSIGNED_KEY }
