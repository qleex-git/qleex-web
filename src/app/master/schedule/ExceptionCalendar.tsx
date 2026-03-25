import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { CalendarOff, X } from 'lucide-react'
import { formatDate, formatWeekday, type ExceptionEntry } from './schedule-utils'

interface ExceptionCalendarProps {
  calendarDays: string[]
  exceptionMap: Map<string, ExceptionEntry>
  customHoursDate: string | null
  customStart: string
  customEnd: string
  onToggleDayOff: (date: string) => void
  onOpenCustomHours: (date: string) => void
  onCustomStartChange: (value: string) => void
  onCustomEndChange: (value: string) => void
  onSaveCustomHours: () => void
  onCloseCustomHours: () => void
  isSaving: boolean
}

export function ExceptionCalendar({
  calendarDays,
  exceptionMap,
  customHoursDate,
  customStart,
  customEnd,
  onToggleDayOff,
  onOpenCustomHours,
  onCustomStartChange,
  onCustomEndChange,
  onSaveCustomHours,
  onCloseCustomHours,
  isSaving,
}: ExceptionCalendarProps) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <CalendarOff size={18} className="text-muted-foreground" />
        <h2 className="text-lg font-semibold">Выходные и особые дни</h2>
      </div>
      <p className="text-sm text-muted-foreground">
        Нажмите — выходной. Долгое нажатие — особые часы.
      </p>
      <div className="overflow-x-auto -mx-1 px-1 sm:overflow-visible sm:mx-0 sm:px-0">
        <div className="grid grid-cols-7 gap-1 min-w-[280px]">
          {calendarDays.map((dateStr) => {
            const exc = exceptionMap.get(dateStr)
            const isDayOff = exc?.type === 'DAY_OFF'
            const isCustom = exc?.type === 'CUSTOM_HOURS'
            return (
              <button
                key={dateStr}
                onClick={() => onToggleDayOff(dateStr)}
                onContextMenu={(e) => { e.preventDefault(); onOpenCustomHours(dateStr) }}
                className={cn(
                  'flex flex-col items-center rounded-xl p-1 sm:p-1.5 text-[11px] sm:text-xs transition-colors border',
                  isDayOff && 'bg-destructive/10 border-destructive/30 line-through text-muted-foreground',
                  isCustom && 'bg-amber-500/10 border-amber-500/30 text-amber-700',
                  !exc && 'border-transparent hover:bg-muted/50',
                )}
                title={isDayOff ? 'Выходной' : isCustom ? `Особые часы: ${exc.startTime}–${exc.endTime}` : 'Рабочий день'}
              >
                <span className="font-medium">{formatDate(dateStr)}</span>
                <span className="hidden sm:inline text-[10px] text-muted-foreground">{formatWeekday(dateStr)}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Custom hours inline form */}
      {customHoursDate && (
        <div className="rounded-2xl border p-4 space-y-3 bg-card">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">
              Особые часы — {formatDate(customHoursDate)}
            </h3>
            <button onClick={onCloseCustomHours} className="text-muted-foreground hover:text-foreground">
              <X size={16} />
            </button>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <input
              type="time"
              value={customStart}
              onChange={(e) => onCustomStartChange(e.target.value)}
              className="rounded-lg border border-input bg-background px-2 h-10 text-base flex-1"
            />
            <span className="text-muted-foreground hidden sm:inline">—</span>
            <input
              type="time"
              value={customEnd}
              onChange={(e) => onCustomEndChange(e.target.value)}
              className="rounded-lg border border-input bg-background px-2 h-10 text-base flex-1"
            />
          </div>
          <Button
            size="sm"
            className="w-full rounded-xl"
            onClick={onSaveCustomHours}
            disabled={isSaving}
          >
            Сохранить
          </Button>
        </div>
      )}
    </div>
  )
}
