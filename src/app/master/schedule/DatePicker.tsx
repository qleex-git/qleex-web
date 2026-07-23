'use client'

import { useState } from 'react'
import { format, parse, startOfDay, isBefore } from 'date-fns'
import { ru } from 'date-fns/locale'
import { CalendarIcon } from 'lucide-react'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'

// Shared «выбор даты» button + popover calendar for the /master/schedule
// surfaces. Extracted from VacationSection so the cyclic-schedule editor
// («первый рабочий день», validity period) reuses the exact same control
// instead of re-growing its own. Values are `yyyy-MM-dd` strings — the shape
// the LocalDate endpoints expect.

interface DatePickerProps {
  value: string
  onChange: (iso: string) => void
  min?: string
  placeholder?: string
  disabled?: boolean
  'aria-label'?: string
}

export function DatePicker({
  value,
  onChange,
  min,
  placeholder = 'Выберите дату',
  disabled,
  'aria-label': ariaLabel,
}: DatePickerProps) {
  const [open, setOpen] = useState(false)

  const selected = value ? parse(value, 'yyyy-MM-dd', new Date()) : undefined
  const minDate = min ? parse(min, 'yyyy-MM-dd', new Date()) : startOfDay(new Date())

  function handleSelect(date: Date | undefined) {
    if (!date) return
    onChange(format(date, 'yyyy-MM-dd'))
    setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          aria-label={ariaLabel}
          className={cn(
            'flex h-11 w-full items-center rounded-xl border bg-surface-base px-4 text-left text-sm transition-colors',
            'hover:border-primary/40 focus:border-primary focus:ring-2 focus:ring-primary/10 focus:outline-none',
            value ? 'text-foreground font-medium' : 'text-muted-foreground/50',
            disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer',
            'border-border-rest',
          )}
        >
          <span className="flex-1">
            {selected ? format(selected, 'd MMMM yyyy', { locale: ru }) : placeholder}
          </span>
          <CalendarIcon className="h-4 w-4 text-muted-foreground/40 shrink-0" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={selected}
          onSelect={handleSelect}
          defaultMonth={selected ?? minDate}
          disabled={(date) => isBefore(date, startOfDay(minDate))}
          startMonth={minDate}
        />
      </PopoverContent>
    </Popover>
  )
}
