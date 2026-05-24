'use client'

import { useMemo, useState } from 'react'
import {
  format,
  parse,
  subYears,
  startOfDay,
  isValid,
  isAfter,
  isBefore,
} from 'date-fns'
import { CalendarIcon } from 'lucide-react'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'

/**
 * Birth-date picker with both keyboard input (masked DD.MM.YYYY) AND
 * a popover calendar (year + month dropdowns).
 *
 * Why both:
 *  - Desktop power-users can type 15011985 and tab away — fastest path.
 *  - Mobile users tap the calendar icon → year-dropdown → month-dropdown
 *    → day → done. No native <input type=date> quirks.
 *  - Browser `autocomplete="bday"` triggers saved-DOB autofill where
 *    available (Chrome / Safari).
 *
 * Validation:
 *  - Output is `null` whenever the value is not fully valid:
 *      * empty input
 *      * partial typing (< 10 chars)
 *      * typed 10 chars but date is impossible (e.g. 32.13.1985)
 *      * typed 10 chars but date is outside legal 18-100 yr range
 *  - On 10 chars of valid + in-range typing, emits ISO `YYYY-MM-DD`.
 *  - On picker selection (calendar click), emits ISO immediately and
 *    closes the popover.
 *
 * Defence-in-depth: server still calls `Period.between(birthDate, today)`
 * in `AuthService.completePendingRegistration` — the picker's UI clamp
 * via `startMonth`/`endMonth` is just to spare the user a server round-
 * trip on impossible inputs.
 *
 * Visual feedback:
 *  - When the user typed 10 chars but the date is invalid OR the parent
 *    passed `invalid=true`, the input border turns red. Parent stays in
 *    control of the inline hint/error/success text below.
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
  invalid: invalidProp,
  placeholder = 'ДД.ММ.ГГГГ',
  testId = 'auth-consent-birth-date',
  ariaDescribedBy,
  today: todayProp,
}: BirthDatePickerProps) {
  const [open, setOpen] = useState(false)

  const today = useMemo(() => startOfDay(todayProp ?? new Date()), [todayProp])
  const endMonth = useMemo(() => subYears(today, MIN_AGE), [today])
  const startMonth = useMemo(() => subYears(today, MAX_AGE), [today])

  // Local masked-text state; the canonical ISO value lives in the parent.
  const [inputText, setInputText] = useState<string>(() => isoToMasked(value))
  // True when the user typed a full 10-char date but it's invalid /
  // out-of-range. Used to paint the input red without involving the parent.
  const [typedInvalid, setTypedInvalid] = useState(false)

  // Sync masked-text + invalid flag when the external `value` prop
  // changes (e.g. user picked a day from the calendar popover, or parent
  // reset to null). Uses the "adjusting state when a prop changes"
  // pattern from the React docs — runs during render, no useEffect, no
  // ESLint `set-state-in-effect` flag.
  const [prevValue, setPrevValue] = useState(value)
  if (value !== prevValue) {
    setPrevValue(value)
    setInputText(isoToMasked(value))
    if (value !== null) setTypedInvalid(false)
  }

  function handleInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const rawValue = e.target.value
    // Browser autofill via `autocomplete="bday"` writes the ISO form
    // `YYYY-MM-DD` per the WHATWG spec (Chrome / Safari behaviour). If
    // we strip non-digits first we'd mis-interpret "1985-01-15" as
    // DDMMYYYY → "19.85.0115" — garbled date + the user has no idea
    // why their autofill failed. Detect ISO BEFORE stripping and
    // reorder to DDMMYYYY so the rest of the pipeline is unchanged.
    const isoAutofill = rawValue.match(/^(\d{4})-(\d{2})-(\d{2})$/)
    const digits = isoAutofill
      ? `${isoAutofill[3]}${isoAutofill[2]}${isoAutofill[1]}`
      : rawValue.replace(/\D/g, '')
    const raw = digits.slice(0, 8)
    setInputText(applyMask(raw))

    if (raw.length < 8) {
      // Not enough digits yet — clear external value + invalid flag.
      setTypedInvalid(false)
      if (value !== null) onChange(null)
      return
    }

    // 8 digits — parse + validate.
    const dd = raw.slice(0, 2)
    const mm = raw.slice(2, 4)
    const yyyy = raw.slice(4, 8)
    const iso = `${yyyy}-${mm}-${dd}`
    const parsed = parse(iso, 'yyyy-MM-dd', new Date())
    // `format(parsed, 'yyyy-MM-dd') === iso` catches calendar normalisation
    // like 31.02 silently becoming Mar 03 — reject those as invalid.
    const validFormat = isValid(parsed) && format(parsed, 'yyyy-MM-dd') === iso
    const inRange =
      validFormat &&
      !isBefore(parsed, startMonth) &&
      !isAfter(parsed, endMonth)

    if (inRange) {
      setTypedInvalid(false)
      onChange(iso)
    } else {
      setTypedInvalid(true)
      onChange(null)
    }
  }

  function handlePickerSelect(date: Date | undefined) {
    if (!date) {
      onChange(null)
      return
    }
    setTypedInvalid(false)
    onChange(format(date, 'yyyy-MM-dd'))
    setOpen(false)
  }

  const selected = useMemo(
    () => (value ? parse(value, 'yyyy-MM-dd', new Date()) : undefined),
    [value],
  )
  // First-open default month: user's pick if any, else the middle of the
  // legal range (today − 25y) so first-timers don't land on 1925 or
  // today − 18y exactly.
  const defaultMonth = useMemo(
    () => selected ?? subYears(today, 25),
    [selected, today],
  )

  const visuallyInvalid = invalidProp || typedInvalid

  return (
    <div className="relative mt-2">
      <input
        type="text"
        inputMode="numeric"
        autoComplete="bday"
        data-testid={testId}
        placeholder={placeholder}
        value={inputText}
        onChange={handleInputChange}
        aria-label="Дата рождения"
        aria-required="true"
        aria-describedby={ariaDescribedBy}
        aria-invalid={visuallyInvalid || undefined}
        maxLength={10}
        className={cn(
          'h-12 w-full rounded-xl border bg-surface-base pl-3.5 pr-12 text-sm outline-none transition-colors',
          'focus:ring-2 focus:ring-primary/10 focus:border-primary',
          visuallyInvalid
            ? 'border-state-error focus:border-state-error focus:ring-state-error/10'
            : 'border-border-interactive',
        )}
      />
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            data-testid={`${testId}-trigger`}
            className="absolute right-1.5 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-surface-tinted hover:text-foreground"
          >
            <CalendarIcon className="h-4 w-4" aria-hidden="true" />
            <span className="sr-only">Открыть календарь</span>
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="end">
          <Calendar
            mode="single"
            selected={selected}
            onSelect={handlePickerSelect}
            defaultMonth={defaultMonth}
            captionLayout="dropdown"
            startMonth={startMonth}
            endMonth={endMonth}
            disabled={{ before: startMonth, after: endMonth }}
            classNames={{
              month_caption: 'flex justify-center items-center gap-2 py-1 pb-2',
              caption_label: 'sr-only',
              dropdowns: 'flex items-center gap-1.5',
              dropdown_root: cn(
                'relative inline-flex items-center rounded-lg px-2.5 py-1',
                'bg-surface-tinted hover:bg-surface-tinted/70 transition-colors',
                'focus-within:ring-2 focus-within:ring-primary/20',
              ),
              dropdown: cn(
                'appearance-none bg-transparent pr-5 text-sm font-semibold capitalize',
                'cursor-pointer outline-none',
              ),
              chevron: 'h-3.5 w-3.5 text-text-muted',
              nav: 'hidden',
            }}
          />
        </PopoverContent>
      </Popover>
    </div>
  )
}

// ──────────────────────────────────────────────────────────────────────
// Helpers

/** ISO `YYYY-MM-DD` → masked `DD.MM.YYYY` (or '' for null / invalid). */
function isoToMasked(iso: string | null | undefined): string {
  if (!iso) return ''
  const [y, m, d] = iso.split('-')
  if (!y || !m || !d) return ''
  return `${d}.${m}.${y}`
}

/** Raw digits (0-8 chars) → progressive mask DD / DD.MM / DD.MM.YYYY. */
function applyMask(raw: string): string {
  if (raw.length <= 2) return raw
  if (raw.length <= 4) return `${raw.slice(0, 2)}.${raw.slice(2)}`
  return `${raw.slice(0, 2)}.${raw.slice(2, 4)}.${raw.slice(4, 8)}`
}
