'use client'

/* eslint-disable @next/next/no-img-element --
 * User-uploaded avatars/portfolio photos served from backend. Migrate to
 * next/image once the backend image hostname is added to next.config.ts
 * remotePatterns (currently only localhost is whitelisted).
 */

import Link from 'next/link'
import { Clock, Briefcase, Trash2, Pencil, Palmtree } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { SalonMasterData } from '@/lib/api'

interface SalonMasterCardProps {
  master: SalonMasterData
  onEdit: () => void
  onEditSchedule: () => void
  onEditServices: () => void
  onDelete: () => void
  isDeleting: boolean
}

export function SalonMasterCard({ master, onEdit, onEditSchedule, onEditServices, onDelete, isDeleting }: SalonMasterCardProps) {
  const activeDays = master.schedule.length
  const serviceCount = master.services.length

  return (
    <div className="rounded-2xl border border-border-rest bg-white p-4 space-y-3">
      {/* Header */}
      <div className="flex items-center gap-3">
        {master.avatarUrl ? (
          <img
            src={master.avatarUrl}
            alt={master.displayName}
            className="h-10 w-10 rounded-full object-cover"
          />
        ) : (
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-[14px] font-semibold text-primary">
            {master.displayName.charAt(0).toUpperCase()}
          </div>
        )}
        <div className="flex-1 min-w-0">
          <Link href={`/master/salon/${master.id}`} className="text-[15px] font-semibold text-foreground truncate hover:text-primary transition-colors block">
            {master.displayName}
          </Link>
          <div className="flex items-center gap-1.5 flex-wrap">
            {master.onVacation && (
              <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-accent">
                <Palmtree size={10} /> В отпуске
              </span>
            )}
            {master.bufferMinutes > 0 && (
              <span className="text-[11px] text-foreground/40">буфер {master.bufferMinutes} мин</span>
            )}
            {master.bio && !master.onVacation && master.bufferMinutes === 0 && (
              <p className="text-[12px] text-muted-foreground line-clamp-1">{master.bio}</p>
            )}
          </div>
        </div>
        <button
          onClick={onEdit}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-surface-tinted transition-colors"
          aria-label="Редактировать"
        >
          <Pencil size={14} />
        </button>
      </div>

      {/* Quick actions */}
      <div className="flex gap-2">
        <button
          onClick={onEditSchedule}
          className={cn(
            'flex flex-1 items-center justify-center gap-1.5 rounded-xl py-3 text-[12px] font-medium transition-colors',
            activeDays > 0
              ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
              : 'bg-surface-tinted text-muted-foreground hover:bg-surface-tinted/80',
          )}
        >
          <Clock size={13} />
          {activeDays > 0 ? `${activeDays} дн.` : 'Расписание'}
        </button>
        <button
          onClick={onEditServices}
          className={cn(
            'flex flex-1 items-center justify-center gap-1.5 rounded-xl py-3 text-[12px] font-medium transition-colors',
            serviceCount > 0
              ? 'bg-blue-50 text-blue-700 hover:bg-blue-100'
              : 'bg-surface-tinted text-muted-foreground hover:bg-surface-tinted/80',
          )}
        >
          <Briefcase size={13} />
          {serviceCount > 0 ? `${serviceCount} услуг` : 'Услуги'}
        </button>
        <button
          onClick={onDelete}
          disabled={isDeleting}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
          aria-label="Удалить мастера"
        >
          <Trash2 size={14} />
        </button>
      </div>
    </div>
  )
}
