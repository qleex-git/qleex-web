'use client'

/* eslint-disable @next/next/no-img-element --
 * User-uploaded avatars/portfolio photos served from backend. Migrate to
 * next/image once the backend image hostname is added to next.config.ts
 * remotePatterns (currently only localhost is whitelisted).
 */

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
    <div className="flex items-center gap-2 overflow-x-auto px-1 pb-2 pt-1 scrollbar-none">
      {/* "Все" chip */}
      <button
        type="button"
        onClick={toggleAll}
        className={cn(
          'flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium transition-colors',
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
            'flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium transition-colors',
            isActive(UNASSIGNED_KEY)
              ? 'bg-amber-500 text-white'
              : 'bg-amber-50 text-amber-700 hover:bg-amber-100',
          )}
        >
          <Inbox size={14} />
          <span>Нераспределённые</span>
          {unassignedCount > 0 && (
            <span className="ml-0.5 rounded-full bg-white/20 px-1.5 text-[10px]">{unassignedCount}</span>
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
            'flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium transition-colors',
            isActive(m.id)
              ? 'bg-primary text-white'
              : 'bg-surface-tinted text-foreground hover:bg-surface-tinted/80',
          )}
        >
          {m.avatarUrl ? (
            <img
              src={m.avatarUrl}
              alt=""
              className="h-4 w-4 rounded-full object-cover"
            />
          ) : (
            <div className="flex h-4 w-4 items-center justify-center rounded-full bg-white/20 text-[8px] font-bold">
              {m.displayName.charAt(0)}
            </div>
          )}
          <span>{m.displayName.split(' ')[0]}</span>
          {m.bookingCount > 0 && (
            <span className="ml-0.5 text-[10px] opacity-70">({m.bookingCount})</span>
          )}
        </button>
      ))}

      {/* Active count when filtered */}
      {!isAllSelected && (
        <span className="shrink-0 text-[11px] text-muted-foreground">
          {selectedCount} из {allKeys.length}
        </span>
      )}
    </div>
  )
}

export { UNASSIGNED_KEY }
