'use client'

import { cn } from '@/lib/utils'
import { CalendarClock, Clock, AlertTriangle } from 'lucide-react'

interface PredictedRebookingCardProps {
  avgIntervalDays: number | null
  predictedNextVisit: string | null
  overdueByDays: number | null
}

function formatDate(iso: string): string {
  const d = new Date(iso + 'T00:00:00')
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })
}

export function PredictedRebookingCard({
  avgIntervalDays,
  predictedNextVisit,
  overdueByDays,
}: PredictedRebookingCardProps) {
  if (avgIntervalDays == null && predictedNextVisit == null) return null

  return (
    <div data-testid="predicted-rebooking" className="rounded-xl border p-3 space-y-1.5">
      <p className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
        <CalendarClock size={14} />
        Прогноз возврата
      </p>

      {avgIntervalDays != null && (
        <p data-testid="avg-interval" className="text-sm flex items-center gap-1.5">
          <Clock size={14} className="text-muted-foreground shrink-0" />
          Обычно приходит каждые {avgIntervalDays} дн
        </p>
      )}

      {predictedNextVisit != null && (
        <p data-testid="predicted-next" className="text-sm flex items-center gap-1.5">
          <CalendarClock size={14} className="text-muted-foreground shrink-0" />
          Следующий визит: ~{formatDate(predictedNextVisit)}
        </p>
      )}

      {overdueByDays != null && overdueByDays > 0 && (
        <p
          data-testid="overdue"
          className={cn('text-sm font-medium flex items-center gap-1.5 text-red-600')}
        >
          <AlertTriangle size={14} className="shrink-0" />
          Просрочка: {overdueByDays} дней
        </p>
      )}
    </div>
  )
}
