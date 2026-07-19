'use client'

import { useState } from 'react'
import { ChevronLeft, ChevronRight, CalendarIcon } from 'lucide-react'
import { addDays, isSameDay, format, startOfWeek } from 'date-fns'
import { ru } from 'date-fns/locale'
import { useToday } from '@/hooks/useToday'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Calendar } from '@/components/ui/calendar'
import type { CalendarView } from './CalendarViewToggle'
import { cn } from '@/lib/utils'

interface CalendarDateNavProps {
  date: Date
  view: CalendarView
  onDateChange: (d: Date) => void
}

export function CalendarDateNav({ date, view, onDateChange }: CalendarDateNavProps) {
  const [pickerOpen, setPickerOpen] = useState(false)
  const step = view === 'week' ? 7 : view === '3day' ? 3 : 1
  // F106: useToday returns null until hydration → isToday=false on the server
  // and initial client render, avoiding the SSR mismatch from `new Date()`.
  const today = useToday()
  const isToday = today != null && isSameDay(date, today)

  // Week view snaps to Monday for consistent labeling
  const monday = startOfWeek(date, { weekStartsOn: 1 })
  const label = view === 'week'
    ? `${format(monday, 'd', { locale: ru })}–${format(addDays(monday, 6), 'd MMMM', { locale: ru })}`
    : view === '3day'
      ? `${format(date, 'd', { locale: ru })}–${format(addDays(date, 2), 'd MMMM', { locale: ru })}`
      : format(date, 'd MMMM', { locale: ru })

  const weekday = view === 'day' ? format(date, 'EEEE', { locale: ru }) : null

  return (
    <div className="flex items-center gap-1.5">
      {/* Nav arrows */}
      <button
        onClick={() => onDateChange(addDays(date, -step))}
        className="flex h-11 w-11 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-surface-tinted hover:text-foreground"
        aria-label="Назад"
      >
        <ChevronLeft size={18} />
      </button>

      {/* Date label + picker */}
      <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
        <PopoverTrigger asChild>
          <button className="flex items-center gap-2 rounded-xl px-3 py-1.5 transition-colors hover:bg-surface-tinted group">
            <div className="text-left">
              {weekday && (
                <p className={cn(
                  'text-[11px] font-semibold capitalize leading-none',
                  isToday ? 'text-primary' : 'text-text-muted',
                )}>
                  {isToday ? 'Сегодня' : weekday}
                </p>
              )}
              <p className="text-[15px] font-bold text-foreground leading-tight capitalize mt-0.5">
                {label}
              </p>
            </div>
            <CalendarIcon size={14} className="text-text-muted group-hover:text-foreground transition-colors" />
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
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
        className="flex h-11 w-11 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-surface-tinted hover:text-foreground"
        aria-label="Вперёд"
      >
        <ChevronRight size={18} />
      </button>

      {/* Today button */}
      {!isToday && (
        <button
          onClick={() => onDateChange(today ?? new Date())}
          className="ml-1 rounded-lg bg-primary/8 px-3 py-1.5 text-[11px] font-bold text-primary transition-colors hover:bg-primary/15"
        >
          Сегодня
        </button>
      )}
    </div>
  )
}
