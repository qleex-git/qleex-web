'use client'

import { useMemo, useState } from 'react'
import { format, parse, subYears, startOfDay } from 'date-fns'
import { ru } from 'date-fns/locale'
import { CalendarIcon } from 'lucide-react'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'

/**
 * Birth-date picker — popover Calendar with year+month dropdowns.
 *
 * Uses the project's existing `react-day-picker`-based Calendar
 * (`@/components/ui/calendar`) wrapped in a Popover, mirroring the
 * pattern already in `master/schedule/VacationSection`. The
 * `captionLayout="dropdown"` prop turns the calendar caption into
 * two select-dropdowns (year, month) so the user can jump to
 * 1985-March in two clicks instead of 500 prev-month chevrons.
 *
 * Year range is clamped to **18-100 years ago** (`startMonth`/`endMonth`)
 * — picking an under-18 or impossible-old DOB is physically blocked
 * at the picker level. Defence in depth: server still validates DOB
 * via `Period.between` on `/registration/complete`.
 *
 * Output: ISO `yyyy-MM-dd` string (the format the registration API
 * expects). Empty selection yields `null`.
 */
export interface BirthDatePickerProps {
  value: string | null
  onChange: (iso: string | null) => void
  invalid?: boolean
  placeholder?: string
  testId?: string
  ariaDescribedBy?: string
  /**
   * Today used for clamping the year range. Injectable for SSR
   * determinism + leap-year boundary tests; defaults to `new Date()`.
   */
  today?: Date
}

const MIN_AGE = 18
const MAX_AGE = 100

export function BirthDatePicker({
  value,
  onChange,
  invalid,
  placeholder = 'Выберите дату',
  testId = 'auth-consent-birth-date',
  ariaDescribedBy,
  today: todayProp,
}: BirthDatePickerProps) {
  const [open, setOpen] = useState(false)

  const today = useMemo(() => startOfDay(todayProp ?? new Date()), [todayProp])
  const endMonth = useMemo(() => subYears(today, MIN_AGE), [today])
  const startMonth = useMemo(() => subYears(today, MAX_AGE), [today])

  const selected = useMemo(
    () => (value ? parse(value, 'yyyy-MM-dd', new Date()) : undefined),
    [value],
  )

  // Calendar opens on the user's last pick or, if none, halfway between
  // the legal range — gives a sensible default month for first-time
  // users without biasing to "very young" or "very old".
  const defaultMonth = useMemo(
    () => selected ?? subYears(today, 25),
    [selected, today],
  )

  function handleSelect(date: Date | undefined) {
    if (!date) {
      onChange(null)
      return
    }
    onChange(format(date, 'yyyy-MM-dd'))
    setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          data-testid={testId}
          aria-describedby={ariaDescribedBy}
          className={cn(
            'mt-2 flex h-12 w-full items-center rounded-xl border bg-surface-base px-3.5 text-left text-sm transition-colors',
            'hover:border-primary/40 focus:border-primary focus:ring-2 focus:ring-primary/10 focus:outline-none',
            value ? 'font-medium text-foreground' : 'text-text-muted',
            invalid
              ? 'border-state-error focus:border-state-error focus:ring-state-error/10'
              : 'border-border-interactive',
          )}
        >
          <span className="flex-1">
            {selected ? format(selected, 'd MMMM yyyy', { locale: ru }) : placeholder}
          </span>
          <CalendarIcon className="h-4 w-4 shrink-0 text-text-muted" aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={selected}
          onSelect={handleSelect}
          defaultMonth={defaultMonth}
          captionLayout="dropdown"
          startMonth={startMonth}
          endMonth={endMonth}
          disabled={{ before: startMonth, after: endMonth }}
          classNames={{
            // Caption row: dropdowns sit here, centered, with breathing room
            // — the shared Calendar's flex-h-8 was too tight and clashed
            // with the new dropdown captionLayout.
            month_caption: 'flex justify-center items-center gap-2 py-1 pb-2',
            // Hide the sighted label — the dropdowns ARE the label now;
            // showing both produced duplicate "май май 2001 2001" text.
            // Keep sr-only so screen-readers still announce the month.
            caption_label: 'sr-only',
            // Container for year + month selects
            dropdowns: 'flex items-center gap-1.5',
            // Each native <select> wrapper. dropdown_root contains the
            // select + chevron icon side by side; we make it look like
            // a soft pill button.
            dropdown_root: cn(
              'relative inline-flex items-center rounded-lg px-2.5 py-1',
              'bg-surface-tinted hover:bg-surface-tinted/70 transition-colors',
              'focus-within:ring-2 focus-within:ring-primary/20',
            ),
            // The actual <select>; visually transparent over the wrapper.
            dropdown: cn(
              'appearance-none bg-transparent pr-5 text-sm font-semibold capitalize',
              'cursor-pointer outline-none',
            ),
            // The dropdown chevron icon (rendered by react-day-picker)
            chevron: 'h-3.5 w-3.5 text-text-muted',
            // Hide prev/next month nav — the year+month dropdowns handle
            // navigation more directly for DOB picking (no one wants to
            // chevron through 480 months from today back to 1985).
            nav: 'hidden',
          }}
        />
      </PopoverContent>
    </Popover>
  )
}
