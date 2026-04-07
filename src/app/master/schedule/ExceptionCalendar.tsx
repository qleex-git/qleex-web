import { Section, FormInput } from '@/components/master/MasterForm'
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
    <Section title="Выходные дни" description="Нажмите на дату чтобы отметить выходной">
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
                className={cn(
                  'flex flex-col items-center rounded-xl p-1 sm:p-1.5 text-[11px] sm:text-xs transition-colors border',
                  isDayOff && 'bg-state-error/10 border-state-error/30 line-through text-foreground/40',
                  !isDayOff && 'border-transparent hover:bg-surface-tinted',
                )}
                title={isDayOff ? 'Выходной' : 'Рабочий день'}
              >
                <span className="font-medium">{formatDate(dateStr)}</span>
                <span className="hidden sm:inline text-[10px] text-muted-foreground">{formatWeekday(dateStr)}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Custom hours removed — use Time Blocks section instead */}
    </Section>
  )
}
