'use client'

import { useState } from 'react'
import { format, parse, startOfDay, isBefore } from 'date-fns'
import { ru } from 'date-fns/locale'
import { CalendarIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Section, Field } from '@/components/master/MasterForm'
import { cn } from '@/lib/utils'
import { formatDate } from './schedule-utils'
import { useToday } from '@/hooks/useToday'

// ── Date Picker Button ───────────────────────────────────────

interface DatePickerProps {
  value: string
  onChange: (iso: string) => void
  min?: string
  placeholder?: string
  disabled?: boolean
}

function DatePicker({ value, onChange, min, placeholder = 'Выберите дату', disabled }: DatePickerProps) {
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

// ── Vacation Section ──────────────────────────────────────────

interface VacationSectionProps {
  onVacation: boolean
  vacationEnd: string | undefined
  vacStart: string
  vacEnd: string
  onVacStartChange: (value: string) => void
  onVacEndChange: (value: string) => void
  onSetVacation: () => void
  onClearVacation: () => void
  isSaving: boolean
}

export function VacationSection({
  onVacation, vacationEnd, vacStart, vacEnd,
  onVacStartChange, onVacEndChange, onSetVacation, onClearVacation, isSaving,
}: VacationSectionProps) {
  // F15 — `useToday()` provides an SSR-safe + midnight-refreshed value so
  // the `min` bound on vacation date inputs stays correct across renders.
  // Falls back to undefined during the first render (no min constraint
  // before hydration completes), then snaps to today's ISO string.
  const todayDate = useToday()
  const today = todayDate?.toISOString().split('T')[0]

  return (
    <Section title="Отпуск" description="Клиенты не смогут записаться на период отпуска">
      {onVacation ? (
        <div className="rounded-xl border border-state-warning/30 bg-state-warning/10 p-4 space-y-3">
          <p className="text-sm font-medium text-state-warning">
            Вы в отпуске до {vacationEnd ? formatDate(vacationEnd) : ''}
          </p>
          <Button variant="outline" size="sm" className="rounded-xl" onClick={onClearVacation} disabled={isSaving}>
            Отменить отпуск
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-3">
            <Field label="С" className="flex-1">
              <DatePicker value={vacStart} min={today} onChange={onVacStartChange} />
            </Field>
            <Field label="По" className="flex-1">
              <DatePicker value={vacEnd} min={vacStart || today} onChange={onVacEndChange} />
            </Field>
          </div>
          <Button className="w-full rounded-xl" onClick={onSetVacation} disabled={!vacStart || !vacEnd || isSaving}>
            {isSaving ? 'Сохраняем...' : 'Включить отпуск'}
          </Button>
        </div>
      )}
    </Section>
  )
}
