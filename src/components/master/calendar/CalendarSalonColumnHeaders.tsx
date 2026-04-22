'use client'

/* eslint-disable @next/next/no-img-element --
 * User-uploaded avatars/portfolio photos served from backend. Migrate to
 * next/image once the backend image hostname is added to next.config.ts
 * remotePatterns (currently only localhost is whitelisted).
 */

import { cn } from '@/lib/utils'
import { Inbox } from 'lucide-react'

interface ColumnHeader {
  salonMasterId: string | null
  displayName: string
  avatarUrl: string | null
  isUnassigned: boolean
  bookingCount: number
  workloadPercent?: number | null
}

interface CalendarSalonColumnHeadersProps {
  columns: ColumnHeader[]
  minColumnWidth: number
}

function workloadColor(pct: number): string {
  if (pct < 60) return 'text-emerald-500'
  if (pct <= 85) return 'text-amber-500'
  return 'text-state-error'
}

function workloadBarColor(pct: number): string {
  if (pct < 60) return 'bg-emerald-500'
  if (pct <= 85) return 'bg-amber-500'
  return 'bg-state-error'
}

export function CalendarSalonColumnHeaders({ columns, minColumnWidth }: CalendarSalonColumnHeadersProps) {
  return (
    <div
      className="flex border-b border-border-rest/30 bg-surface-base"
      style={{ minWidth: `${columns.length * minColumnWidth}px` }}
    >
      {/* Time label spacer */}
      <div className="w-11 shrink-0 sm:w-[52px]" />

      {columns.map((col, i) => (
        <div
          key={col.salonMasterId ?? 'unassigned'}
          className={cn(
            'flex flex-1 items-center justify-center gap-1.5 py-2 text-center',
            col.isUnassigned && 'bg-amber-50/50',
            i > 0 && 'border-l border-border-rest/20',
          )}
          style={{ minWidth: `${minColumnWidth}px` }}
        >
          {col.isUnassigned ? (
            <Inbox size={14} className="text-amber-600" />
          ) : col.avatarUrl ? (
            <img
              src={col.avatarUrl}
              alt=""
              className="h-6 w-6 rounded-full object-cover"
            />
          ) : (
            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-[10px] font-bold text-primary">
              {col.displayName.charAt(0)}
            </div>
          )}
          <div className="flex flex-col items-start">
            <span className={cn(
              'text-[11px] font-semibold leading-tight truncate max-w-[80px]',
              col.isUnassigned ? 'text-amber-700' : 'text-foreground',
            )}>
              {col.isUnassigned ? 'Нераспред.' : col.displayName.split(' ')[0]}
            </span>
            <div className="flex items-center gap-1">
              {col.bookingCount > 0 && (
                <span className="text-[11px] text-muted-foreground">{col.bookingCount} зап.</span>
              )}
              {col.workloadPercent != null && (
                <span className={cn('text-[11px] font-semibold', workloadColor(col.workloadPercent))}
                  data-testid="workload-percent"
                >
                  {col.workloadPercent}%
                </span>
              )}
              {col.workloadPercent == null && !col.isUnassigned && (
                <span className="text-[11px] text-muted-foreground">—</span>
              )}
            </div>
            {/* Mini progress bar — desktop only */}
            {col.workloadPercent != null && (
              <div className="hidden sm:block h-1 w-full max-w-[60px] rounded-full bg-border-rest/20 mt-0.5">
                <div
                  className={cn('h-full rounded-full transition-all', workloadBarColor(col.workloadPercent))}
                  style={{ width: `${col.workloadPercent}%` }}
                />
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}
