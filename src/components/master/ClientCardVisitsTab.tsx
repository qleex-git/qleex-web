'use client'

import { useState } from 'react'
import { CalendarDays, ChevronDown, User } from 'lucide-react'
import { useClientVisits } from '@/hooks/useClientCrm'
import { useSalonClientVisits } from '@/hooks/useSalonClientCrm'
import { cn } from '@/lib/utils'
import type { ClientVisit } from '@/types/api'

interface ClientCardVisitsTabProps {
  clientId: string
  salonContext?: boolean
}

const STATUS_LABELS: Record<string, string> = {
  COMPLETED: 'Завершено',
  CANCELLED: 'Отменено',
  NO_SHOW: 'Неявка',
  PENDING: 'Ожидание',
  CONFIRMED: 'Подтверждено',
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' })
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
}

function pluralVisits(n: number): string {
  const mod10 = n % 10, mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return 'визит'
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'визита'
  return 'визитов'
}

export function ClientCardVisitsTab({ clientId, salonContext }: ClientCardVisitsTabProps) {
  // Always call both hooks (one disabled) to satisfy Rules of Hooks
  const individualQuery = useClientVisits(!salonContext ? clientId : undefined)
  const salonQuery = useSalonClientVisits(salonContext ? clientId : undefined)

  const { data: visits, isLoading } = salonContext ? salonQuery : individualQuery

  if (isLoading) {
    return (
      <div className="space-y-3 py-4" data-testid="visits-tab-loading">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-16 rounded-xl motion-shimmer" />
        ))}
      </div>
    )
  }

  if (!visits || visits.length === 0) {
    return (
      <div data-testid="visits-tab-empty" className="flex flex-col items-center justify-center py-12 text-center">
        <CalendarDays size={36} className="text-foreground/20 mb-3" />
        <p className="text-[14px] text-foreground/50">Нет визитов</p>
      </div>
    )
  }

  const totalSpend = visits.reduce((sum: number, v: ClientVisit) => sum + v.priceRubles, 0)

  return (
    <div data-testid="visits-tab" className="space-y-2 py-2">
      {/* Summary */}
      <div className="flex items-center gap-4 px-1 pb-2 text-[12px] text-foreground/40">
        <span>{visits.length} {pluralVisits(visits.length)}</span>
        <span>{totalSpend.toLocaleString('ru-RU')} ₽ всего</span>
      </div>

      {/* Timeline */}
      {visits.map((visit: ClientVisit) => (
        <VisitRow key={visit.bookingId} visit={visit} />
      ))}
    </div>
  )
}

function VisitRow({ visit }: { visit: ClientVisit }) {
  const [expanded, setExpanded] = useState(false)
  const hasNote = visit.masterNote && visit.masterNote.trim().length > 0

  return (
    <div className="rounded-xl border border-border-rest bg-white overflow-hidden">
      <button
        onClick={() => hasNote && setExpanded(e => !e)}
        className={cn(
          'flex w-full items-start gap-3 p-3 text-left transition-colors',
          hasNote && 'hover:bg-surface-tinted/30 cursor-pointer',
        )}
      >
        {/* Date column */}
        <div className="shrink-0 w-14 text-center">
          <p className="text-[13px] font-semibold text-foreground">
            {new Date(visit.startsAt).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}
          </p>
          <p className="text-[11px] text-foreground/40">{formatTime(visit.startsAt)}</p>
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <p className="text-[13px] font-medium text-foreground truncate">{visit.serviceTitle}</p>
            <span className={cn(
              'shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-medium',
              visit.status === 'COMPLETED' && 'bg-state-success/10 text-state-success',
              visit.status === 'CANCELLED' && 'bg-state-error/10 text-state-error',
              visit.status === 'NO_SHOW' && 'bg-surface-gold text-text-gold',
              !['COMPLETED', 'CANCELLED', 'NO_SHOW'].includes(visit.status) && 'bg-surface-tinted text-foreground/50',
            )}>
              {STATUS_LABELS[visit.status] ?? visit.status}
            </span>
          </div>
          <div className="flex items-center gap-2 mt-0.5">
            <span className="text-[12px] text-foreground/50">{visit.priceRubles.toLocaleString('ru-RU')} ₽</span>
            {visit.salonMasterName && (
              <span className="inline-flex items-center gap-0.5 text-[11px] text-foreground/40">
                <User size={10} /> {visit.salonMasterName}
              </span>
            )}
          </div>
        </div>

        {/* Expand indicator */}
        {hasNote && (
          <ChevronDown size={14} className={cn(
            'shrink-0 text-foreground/30 transition-transform mt-1',
            expanded && 'rotate-180',
          )} />
        )}
      </button>

      {/* Expandable note */}
      {expanded && hasNote && (
        <div className="border-t border-border-rest bg-surface-tinted/20 px-3 py-2.5">
          <p className="text-[12px] text-foreground/60 whitespace-pre-wrap">{visit.masterNote}</p>
        </div>
      )}
    </div>
  )
}
