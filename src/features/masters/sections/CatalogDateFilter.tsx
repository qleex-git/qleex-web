'use client'

import { useState } from 'react'
import { CalendarDays } from 'lucide-react'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import { TIME_OF_DAY_OPTIONS } from '@/lib/masters-availability'

interface CatalogDateFilterProps {
  /** Selected date as YYYY-MM-DD, or undefined for "any date". */
  readonly date?: string
  readonly timesOfDay: string[]
  readonly onDateChange: (date: string | undefined) => void
  readonly onTimesOfDayChange: (tods: string[]) => void
}

/** Local YYYY-MM-DD (NOT UTC — avoids an off-by-one near midnight). */
function toYmd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function addDays(base: Date, n: number): Date {
  const d = new Date(base)
  d.setDate(d.getDate() + n)
  return d
}

const chipBase =
  'rounded-full border px-3.5 py-2 text-[13px] font-medium transition-all duration-200'
const chipOn = 'border-border-focus bg-surface-tinted text-primary'
const chipOff = 'border-border-interactive bg-white text-text-secondary hover:border-border-focus hover:bg-surface-tinted'

export function CatalogDateFilter({ date, timesOfDay, onDateChange, onTimesOfDayChange }: CatalogDateFilterProps) {
  const [calOpen, setCalOpen] = useState(false)
  // Midnight-normalised so the `before` matcher doesn't disable today itself.
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const todayYmd = toYmd(today)
  const tomorrowYmd = toYmd(addDays(today, 1))
  // Parse "YYYY-MM-DD" as LOCAL midnight so the calendar highlights the right day.
  const selectedDate = date ? new Date(`${date}T00:00:00`) : undefined
  const isPreset = !date || date === todayYmd || date === tomorrowYmd
  const customLabel = date && !isPreset
    ? new Date(`${date}T00:00:00`).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })
    : 'Выбрать'

  function toggleTod(token: string) {
    onTimesOfDayChange(timesOfDay.includes(token) ? timesOfDay.filter((t) => t !== token) : [...timesOfDay, token])
  }

  return (
    <div>
      <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-text-muted">
        Когда
      </p>
      <div className="flex flex-wrap gap-2">
        <button aria-pressed={!date} className={cn(chipBase, !date ? chipOn : chipOff)} onClick={() => onDateChange(undefined)}>
          Любая дата
        </button>
        <button aria-pressed={date === todayYmd} className={cn(chipBase, date === todayYmd ? chipOn : chipOff)} onClick={() => onDateChange(todayYmd)}>
          Сегодня
        </button>
        <button aria-pressed={date === tomorrowYmd} className={cn(chipBase, date === tomorrowYmd ? chipOn : chipOff)} onClick={() => onDateChange(tomorrowYmd)}>
          Завтра
        </button>
        <Popover open={calOpen} onOpenChange={setCalOpen}>
          <PopoverTrigger asChild>
            <button aria-pressed={!!date && !isPreset} className={cn(chipBase, 'flex items-center gap-1.5', date && !isPreset ? chipOn : chipOff)}>
              <CalendarDays size={14} />
              {customLabel}
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar
              mode="single"
              selected={selectedDate}
              onSelect={(d) => {
                if (d) {
                  onDateChange(toYmd(d))
                  setCalOpen(false)
                }
              }}
              // No past dates; 90-day horizon matches the backend availability cap.
              disabled={{ before: today, after: addDays(today, 90) }}
              defaultMonth={selectedDate ?? today}
            />
          </PopoverContent>
        </Popover>
      </div>

      {/* Time-of-day windows — only meaningful once a date is chosen. */}
      {date && (
        <div className="mt-3 flex flex-wrap gap-2">
          {TIME_OF_DAY_OPTIONS.map((opt) => (
            <button
              key={opt.token}
              title={opt.hint}
              aria-pressed={timesOfDay.includes(opt.token)}
              className={cn(chipBase, timesOfDay.includes(opt.token) ? chipOn : chipOff)}
              onClick={() => toggleTod(opt.token)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
