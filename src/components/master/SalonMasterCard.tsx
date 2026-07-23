'use client'

// F101: migrated to `next/image` (prod hosts in next.config.ts remotePatterns).

import Image from 'next/image'
import Link from 'next/link'
import { Clock, Briefcase, Trash2, Pencil, Palmtree } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Card } from '@/components/ui/card'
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
    <Card variant="flat" padding="sm" className="space-y-3">
      {/* Header */}
      <div className="flex items-center gap-3">
        {master.avatarUrl ? (
          <Image
            src={master.avatarUrl}
            alt={master.displayName}
            width={40}
            height={40}
            className="h-10 w-10 rounded-full object-cover"
          />
        ) : (
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
            {master.displayName.charAt(0).toUpperCase()}
          </div>
        )}
        <div className="flex-1 min-w-0">
          <Link href={`/master/salon/${master.id}`} className="text-base font-semibold text-foreground truncate hover:text-primary transition-colors block">
            {master.displayName}
          </Link>
          <div className="flex items-center gap-1.5 flex-wrap">
            {master.onVacation && (
              <span className="inline-flex items-center gap-0.5 text-xs font-medium text-accent">
                <Palmtree size={10} /> В отпуске
              </span>
            )}
            {master.bufferMinutes > 0 && (
              <span className="text-xs text-foreground/40">буфер {master.bufferMinutes} мин</span>
            )}
            {master.bio && !master.onVacation && master.bufferMinutes === 0 && (
              <p className="text-xs text-muted-foreground line-clamp-1">{master.bio}</p>
            )}
          </div>
        </div>
        <button
          onClick={onEdit}
          className="flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground hover:bg-surface-tinted transition-colors"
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
            'flex flex-1 items-center justify-center gap-1.5 rounded-xl py-3 text-xs font-medium transition-colors',
            activeDays > 0
              ? 'bg-state-success/10 text-state-success hover:bg-state-success/15'
              : 'bg-surface-tinted text-muted-foreground hover:bg-surface-tinted/80',
          )}
        >
          <Clock size={13} />
          {activeDays > 0 ? `${activeDays} дн.` : 'Расписание'}
        </button>
        <button
          onClick={onEditServices}
          className={cn(
            'flex flex-1 items-center justify-center gap-1.5 rounded-xl py-3 text-xs font-medium transition-colors',
            serviceCount > 0
              ? 'bg-state-info/10 text-state-info hover:bg-state-info/15'
              : 'bg-surface-tinted text-muted-foreground hover:bg-surface-tinted/80',
          )}
        >
          <Briefcase size={13} />
          {serviceCount > 0 ? `${serviceCount} услуг` : 'Услуги'}
        </button>
        <button
          onClick={onDelete}
          disabled={isDeleting}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-state-error/10 hover:text-state-error disabled:opacity-40"
          aria-label="Удалить мастера"
        >
          <Trash2 size={14} />
        </button>
      </div>
    </Card>
  )
}
