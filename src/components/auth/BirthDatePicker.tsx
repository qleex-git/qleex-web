'use client'

import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  format,
  isAfter,
  isBefore,
  isValid,
  parse,
  startOfDay,
  subYears,
  differenceInYears,
} from 'date-fns'
import { CalendarIcon } from 'lucide-react'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { formatRussianYears } from '@/lib/age'
import { cn } from '@/lib/utils'

/**
 * Reusable masked DOB picker — single-input + popover calendar with
 * year/month dropdowns. Designed to be the canonical birth-date control
 * across the app (signup consent, profile edit, master/client cards).
 *
 * Inputs accepted:
 *  - Manual typing `DD.MM.YYYY` (digits-only, auto-formatted)
 *  - Browser autofill (`autocomplete="bday"`, WHATWG ISO `YYYY-MM-DD`)
 *  - Paste `DD.MM.YYYY` / `DD-MM-YYYY` / `DDMMYYYY` (separator-agnostic)
 *  - Calendar popover (click icon → year-dropdown → month-dropdown → day)
 *
 * Caret preservation:
 *  - On typing/editing, the digit-count-before-caret is tracked and the
 *    caret is restored to the same digit position after the mask is
 *    re-applied. Mid-string edits no longer kick the caret to the end.
 *  - Backspace through a separator dot deletes the digit before the dot
 *    (handled via onKeyDown) — matches the behaviour of native
 *    masked-input libraries (react-imask, react-input-mask).
 *
 * Validation (self-contained, output is `null` for any non-valid state):
 *  - empty / partial typing → no error, muted hint
 *  - 10 chars typed but impossible (32.13.1985) → error
 *  - 10 chars typed but younger than {@link MIN_AGE} → error
 *  - 10 chars typed but older than {@link MAX_AGE} → error
 *  - valid → emits ISO `YYYY-MM-DD`, shows «Вам N лет ✓»
 *
 * Server-side `Period.between` check in
 * `AuthService.completePendingRegistration` is the authoritative gate;
 * this component is UX-only and exists to spare the user a round-trip
 * on impossible inputs.
 *
 * Accessibility:
 *  - Associated <label> + `aria-labelledby` (no orphan placeholder text)
 *  - `aria-required="true"` (WCAG 2.1 SC 1.3.5 Level AA)
 *  - `aria-invalid` mirrors the visual error state
 *  - `aria-describedby` points at the live status line below the input
 *  - Status line uses `role="alert"` for errors and `role="status"` for
 *    progress / success — screen-readers announce changes as the user
 *    types without re-reading the whole form
 *  - Calendar trigger has an sr-only «Открыть календарь» label so
 *    screen-readers don't announce just an SVG icon
 */
export interface BirthDatePickerProps {
  /** Canonical value lives in the parent: ISO `YYYY-MM-DD` or `null`. */
  value: string | null
  /** Called with valid ISO on completion, `null` on any invalid state. */
  onChange: (iso: string | null) => void
  /**
   * Visible label rendered above the input. Pass `null` to hide for
   * cases where the parent renders a custom field layout.
   * Defaults to «Дата рождения».
   */
  label?: string | null
  /** Show the red `*` next to the label + apply `aria-required`. */
  required?: boolean
  /** Override the default placeholder («ДД.ММ.ГГГГ»). */
  placeholder?: string
  /**
   * Stable test id for the input. The calendar trigger gets
   * `${testId}-trigger`, the status line `${testId}-status`.
   */
  testId?: string
  /** Wrapper className for layout integration. */
  className?: string
  /**
   * Today used for the legal year range + age computation. Injectable
   * for SSR determinism + leap-year boundary tests. Defaults to
   * `new Date()` — but pass `useToday()` for SSR-safe pages.
   */
  today?: Date
}

/** Minimum allowed age in completed years. */
const MIN_AGE = 18

/**
 * Maximum allowed age in completed years. Set high enough to cover the
 * verified oldest-living-person record + a margin; not the place to
 * enforce «sounds reasonable» — that's a copy concern.
 */
const MAX_AGE = 121

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/

type StatusKind = 'empty' | 'partial' | 'invalid-format' | 'underage' | 'overage' | 'valid'

interface Status {
  kind: StatusKind
  /** `null` for empty (no message rendered). */
  message: string | null
  tone: 'muted' | 'success' | 'error'
  /** Resolved ISO for the `valid` kind, otherwise `null`. */
  iso: string | null
}

export function BirthDatePicker({
  value,
  onChange,
  label = 'Дата рождения',
  required = true,
  placeholder = 'ДД.ММ.ГГГГ',
  testId = 'birth-date-picker',
  className,
  today: todayProp,
}: BirthDatePickerProps) {
  const [open, setOpen] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  // Cursor position to restore after the mask is reapplied. `null`
  // means «don't touch the cursor» (initial render / external sync).
  const pendingCursorRef = useRef<number | null>(null)

  const today = useMemo(() => startOfDay(todayProp ?? new Date()), [todayProp])
  const endMonth = useMemo(() => subYears(today, MIN_AGE), [today])
  const startMonth = useMemo(() => subYears(today, MAX_AGE), [today])

  // Local masked-text state mirrors the parent's ISO via isoToMasked.
  const [inputText, setInputText] = useState<string>(() => isoToMasked(value))

  // Sync masked text when external `value` changes (e.g. picker click
  // emits a new ISO into the parent which flows back here). Uses the
  // React docs "Adjusting state when a prop changes" pattern — runs
  // during render, no useEffect, no `react-hooks/set-state-in-effect`
  // lint flag.
  //
  // Skip the re-mask when the current local text already represents the
  // same ISO (or same null). Otherwise typing past a valid date —
  // backspace from "15.01.1985" to "15.01.198" — would emit
  // `onChange(null)`, the parent would echo `value=null` back here, and
  // this block would wipe the in-progress text to '' instead of leaving
  // the partial digits alone.
  const [prevValue, setPrevValue] = useState(value)
  if (value !== prevValue) {
    setPrevValue(value)
    const currentIso = parseMasked(inputText, { today, startMonth, endMonth }).iso
    if (currentIso !== value) {
      setInputText(isoToMasked(value))
    }
  }

  // After every render, if we scheduled a caret restore, apply it.
  // useLayoutEffect (not useEffect) so the browser hasn't painted the
  // input-with-default-end-caret before we move it.
  useLayoutEffect(() => {
    if (pendingCursorRef.current !== null && inputRef.current) {
      const pos = pendingCursorRef.current
      inputRef.current.setSelectionRange(pos, pos)
      pendingCursorRef.current = null
    }
  })

  function commitMaskedText(masked: string, cursorTarget: number) {
    setInputText(masked)
    pendingCursorRef.current = cursorTarget
    const next = parseMasked(masked, { today, startMonth, endMonth })
    if (next.iso !== value) onChange(next.iso)
  }

  function handleInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const rawValue = e.target.value
    const caret = e.target.selectionStart ?? rawValue.length

    // Browser autofill via `autocomplete="bday"` writes ISO `YYYY-MM-DD`
    // per the WHATWG spec (Chrome / Safari). Detect BEFORE stripping
    // separators — otherwise digit-order becomes "19850115" which we'd
    // parse as DD=19, MM=85 → silently invalid.
    const isoMatch = rawValue.match(ISO_RE)
    if (isoMatch) {
      const [, yyyy, mm, dd] = isoMatch
      const digits = `${dd}${mm}${yyyy}`
      const masked = applyMask(digits)
      commitMaskedText(masked, masked.length)
      return
    }

    const allDigits = rawValue.replace(/\D/g, '').slice(0, 8)
    const masked = applyMask(allDigits)
    // Preserve caret: count the digit-position of the caret in the
    // original (separator-bearing) value, then find the same digit
    // position in the freshly masked output.
    const digitsBefore = rawValue.slice(0, caret).replace(/\D/g, '').length
    const cursorTarget = positionAfterNthDigit(masked, digitsBefore)
    commitMaskedText(masked, cursorTarget)
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key !== 'Backspace') return
    const input = e.currentTarget
    const start = input.selectionStart ?? 0
    const end = input.selectionEnd ?? 0
    // Range delete: let the browser handle it (handleInputChange will
    // re-mask after).
    if (start !== end) return
    // If the character about to be deleted is a separator dot, the
    // user's intent is to delete the digit BEFORE the dot. Swallow the
    // event and replay the deletion ourselves.
    if (start > 0 && input.value[start - 1] === '.') {
      e.preventDefault()
      // Delete the digit at start - 2 (the dot lives at start - 1).
      const newText = input.value.slice(0, start - 2) + input.value.slice(start - 1)
      const newDigits = newText.replace(/\D/g, '').slice(0, 8)
      const masked = applyMask(newDigits)
      const digitsBefore = newText
        .slice(0, start - 2)
        .replace(/\D/g, '').length
      const cursorTarget = positionAfterNthDigit(masked, digitsBefore)
      commitMaskedText(masked, cursorTarget)
    }
  }

  function handlePickerSelect(date: Date | undefined) {
    if (!date) {
      if (value !== null) onChange(null)
      return
    }
    const iso = format(date, 'yyyy-MM-dd')
    if (iso !== value) onChange(iso)
    setOpen(false)
  }

  // Status derives purely from inputText (single source of truth for
  // what the user sees). Memoised so screen-readers don't get spammed.
  const status = useMemo<Status>(
    () => parseMasked(inputText, { today, startMonth, endMonth }),
    [inputText, today, startMonth, endMonth],
  )

  const selected = useMemo(
    () => (value ? parse(value, 'yyyy-MM-dd', today) : undefined),
    [value, today],
  )
  // First-open default month: the user's pick if any, else mid-range
  // (today − 25y) — sensible neutral starting point.
  const defaultMonth = useMemo(
    () => selected ?? subYears(today, 25),
    [selected, today],
  )

  const isError = status.tone === 'error'
  const labelId = `${testId}-label`
  const statusId = `${testId}-status`

  return (
    <div className={cn('space-y-2', className)}>
      {/* Using <span> + aria-labelledby on the input rather than a
          <label htmlFor> to avoid the jsx-a11y/label-has-for trap that
          requires nesting. Functionally equivalent for screen readers
          since the input also carries aria-labelledby + aria-required. */}
      {label !== null && (
        <span
          id={labelId}
          className="block text-sm font-medium text-foreground"
        >
          {label}
          {required && <span className="ml-1 text-state-error" aria-hidden="true">*</span>}
        </span>
      )}
      <div className="relative">
        <input
          id={testId}
          ref={inputRef}
          type="text"
          inputMode="numeric"
          autoComplete="bday"
          data-testid={testId}
          placeholder={placeholder}
          value={inputText}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          aria-labelledby={label !== null ? labelId : undefined}
          aria-label={label === null ? 'Дата рождения' : undefined}
          aria-required={required || undefined}
          aria-describedby={status.message ? statusId : undefined}
          aria-invalid={isError || undefined}
          maxLength={10}
          className={cn(
            'h-12 w-full rounded-xl border bg-surface-base pl-3.5 pr-12 text-sm outline-none transition-colors',
            'text-foreground placeholder:text-text-placeholder',
            'focus:ring-2 focus:ring-primary/10 focus:border-primary',
            isError
              ? 'border-state-error focus:border-state-error focus:ring-state-error/10'
              : 'border-border-interactive',
          )}
        />
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              data-testid={`${testId}-trigger`}
              className="absolute right-1.5 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-surface-tinted hover:text-foreground"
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
      {status.message && (
        <p
          id={statusId}
          data-testid={`${testId}-status`}
          role={isError ? 'alert' : 'status'}
          className={cn(
            'text-xs',
            status.tone === 'success' && 'text-state-success',
            status.tone === 'error' && 'text-state-error',
            status.tone === 'muted' && 'text-text-muted',
          )}
        >
          {status.message}
        </p>
      )}
    </div>
  )
}

// ──────────────────────────────────────────────────────────────────────
// Pure helpers (exported for unit tests + reuse)

interface ParseContext {
  today: Date
  startMonth: Date
  endMonth: Date
}

/**
 * Parse a masked DOB string into a {@link Status} record. Pure function;
 * exported so tests can hit every branch without rendering the picker.
 */
export function parseMasked(text: string, ctx: ParseContext): Status {
  if (text.length === 0) {
    return { kind: 'empty', message: null, tone: 'muted', iso: null }
  }
  const digits = text.replace(/\D/g, '')
  if (digits.length < 8) {
    return {
      kind: 'partial',
      message: 'Введите дату полностью',
      tone: 'muted',
      iso: null,
    }
  }
  const dd = digits.slice(0, 2)
  const mm = digits.slice(2, 4)
  const yyyy = digits.slice(4, 8)
  const iso = `${yyyy}-${mm}-${dd}`
  const parsed = parse(iso, 'yyyy-MM-dd', ctx.today)
  // `format` round-trip catches calendar normalisation (e.g. 31.02
  // silently becoming Mar 03) — reject those as impossible dates.
  const formatOk = isValid(parsed) && format(parsed, 'yyyy-MM-dd') === iso
  if (!formatOk) {
    return {
      kind: 'invalid-format',
      message: 'Такой даты не существует',
      tone: 'error',
      iso: null,
    }
  }
  if (isBefore(parsed, ctx.startMonth)) {
    return {
      kind: 'overage',
      message: 'Проверьте год рождения',
      tone: 'error',
      iso: null,
    }
  }
  if (isAfter(parsed, ctx.endMonth)) {
    return {
      kind: 'underage',
      message: `Регистрация доступна с ${MIN_AGE} лет`,
      tone: 'error',
      iso: null,
    }
  }
  const age = differenceInYears(ctx.today, parsed)
  return {
    kind: 'valid',
    message: `Вам ${formatRussianYears(age)} ✓`,
    tone: 'success',
    iso,
  }
}

/** ISO `YYYY-MM-DD` → masked `DD.MM.YYYY`. Returns '' for invalid input. */
export function isoToMasked(iso: string | null | undefined): string {
  if (!iso) return ''
  const match = iso.match(ISO_RE)
  if (!match) return ''
  const [, y, m, d] = match
  return `${d}.${m}.${y}`
}

/** Raw digits (0-8 chars) → progressive mask DD / DD.MM / DD.MM.YYYY. */
export function applyMask(raw: string): string {
  if (raw.length <= 2) return raw
  if (raw.length <= 4) return `${raw.slice(0, 2)}.${raw.slice(2)}`
  return `${raw.slice(0, 2)}.${raw.slice(2, 4)}.${raw.slice(4, 8)}`
}

/**
 * Find the position just after the Nth digit in [text]. Used to restore
 * the caret after a mask reapply: if the user's caret was after `n`
 * digits in the old string, place it after `n` digits in the new one.
 *
 * Returns `text.length` when there are fewer than `n` digits.
 */
export function positionAfterNthDigit(text: string, n: number): number {
  if (n <= 0) return 0
  let count = 0
  for (let i = 0; i < text.length; i++) {
    if (/\d/.test(text.charAt(i))) {
      count++
      if (count === n) return i + 1
    }
  }
  return text.length
}
