'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import { addDays } from 'date-fns'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Calendar } from '@/components/ui/calendar'
import { formatDayLabel, formatWeekLabel } from './calendar-utils'
import type { CalendarView } from './CalendarViewToggle'
import { useState } from 'react'

interface CalendarDateNavProps {
  date: Date
  view: CalendarView
  onDateChange: (d: Date) => void
}

export function CalendarDateNav({ date, view, onDateChange }: CalendarDateNavProps) {
  const [pickerOpen, setPickerOpen] = useState(false)
  const step = view === 'week' ? 7 : 1
  const label = view === 'week' ? formatWeekLabel(date) : formatDayLabel(date)

  const isToday = new Date().toDateString() === date.toDateString()

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={() => onDateChange(addDays(date, -step))}
        className="flex h-9 w-9 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-surface-tinted"
        aria-label="Назад"
      >
        <ChevronLeft size={18} />
      </button>

      <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
        <PopoverTrigger asChild>
          <button className="rounded-xl px-3 py-1.5 text-[14px] font-semibold text-foreground capitalize transition-colors hover:bg-surface-tinted">
            {label}
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="center">
          <Calendar
            mode="single"
            selected={date}
            onSelect={(d) => { if (d) { onDateChange(d); setPickerOpen(false) } }}
            defaultMonth={date}
          />
        </PopoverContent>
      </Popover>

      <button
        onClick={() => onDateChange(addDays(date, step))}
        className="flex h-9 w-9 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-surface-tinted"
        aria-label="Вперёд"
      >
        <ChevronRight size={18} />
      </button>

      {!isToday && (
        <button
          onClick={() => onDateChange(new Date())}
          className="rounded-xl border border-border-rest px-3 py-1.5 text-[12px] font-medium text-muted-foreground transition-colors hover:bg-surface-tinted hover:text-foreground"
        >
          Сегодня
        </button>
      )}
    </div>
  )
}
