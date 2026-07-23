'use client'

import { useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Section } from '@/components/master/MasterForm'
import { TimeInput } from '@/components/master/TimeInput'
import { FormError } from '@/components/ui/form-error'
import { GridEdgeHint, useSyncedGridScroll } from '@/components/master/calendar/gridScroll'
import { cn } from '@/lib/utils'
import {
  MAX_SCHEDULE_EXCEPTIONS,
  WEEKDAY_HEADERS,
  addMonths,
  formatDate,
  formatMonthLabel,
  formatWeekday,
  leadingBlanks,
  monthDays,
  monthOf,
  type ExceptionEntry,
} from './schedule-utils'

interface ExceptionCalendarProps {
  /**
   * Today in the master's timezone (`YYYY-MM-DD`). It is the floor of the whole
   * widget: the server rejects an exception on a past date, so nothing before it
   * is editable and the pager cannot walk behind its month.
   */
  today: string
  exceptionMap: Map<string, ExceptionEntry>
  /** Legacy single-action mode: tapping a date flips «выходной» on/off. */
  onToggleDayOff: (date: string) => void
  /**
   * Rich mode. Wire all three and a tap opens a per-date editor covering the
   * three real states of a date: рабочий день / выходной / особые часы
   * (CUSTOM_HOURS). Omitted → the component keeps the legacy toggle behaviour.
   */
  onSetDayOff?: (date: string) => void
  onSetCustomHours?: (date: string, startTime: string, endTime: string) => void
  onClearException?: (date: string) => void
  /**
   * How many exceptions the master already has stored. The server refuses a NEW
   * date at 365 (`MAX_SCHEDULE_EXCEPTIONS`) while still allowing an existing one
   * to be edited, because that path is an upsert over an existing row.
   */
  exceptionCount?: number
  /**
   * The master's «шаг записи» — the custom-hours window bounds a real booking
   * grid, so the presets offered here are the starts a client can actually get.
   */
  slotStepMinutes?: number
}

/** Backend rule — MasterScheduleCommandService.upsertScheduleException. */
const MIN_CUSTOM_WINDOW_MINUTES = 30

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return (h ?? 0) * 60 + (m ?? 0)
}

/**
 * Mirrors the server-side CUSTOM_HOURS validation (end > start, ≥30 min) so a
 * window that the backend would reject with a 409 never leaves the browser.
 */
function customHoursError(startTime: string, endTime: string): string | null {
  const span = toMinutes(endTime) - toMinutes(startTime)
  if (span <= 0) return 'Конец должен быть позже начала'
  if (span < MIN_CUSTOM_WINDOW_MINUTES) return `Минимальное окно особых часов — ${MIN_CUSTOM_WINDOW_MINUTES} минут`
  return null
}

export function ExceptionCalendar({
  today,
  exceptionMap,
  onToggleDayOff,
  onSetDayOff,
  onSetCustomHours,
  onClearException,
  exceptionCount = 0,
  slotStepMinutes,
}: ExceptionCalendarProps) {
  const editable = !!(onSetDayOff && onSetCustomHours && onClearException)

  // ── Month pager ──
  //
  // Was `Array.from({length: 30})` from today with no way to move, which made a
  // разовый выходной 40 days out unreachable and pushed «отпуск в сентябре» into
  // the separate VacationSection. Paging is purely a rendering concern: the GET
  // (`/app/masters/me/schedule-exceptions`) takes no date window and returns the
  // master's whole set, so moving months never needs a refetch and never drops a
  // row stored on a month that is not currently on screen.
  const firstMonth = monthOf(today)
  const [month, setMonth] = useState(firstMonth)
  const atFirstMonth = month <= firstMonth

  const days = useMemo(() => monthDays(month), [month])
  const blanks = useMemo(() => (days[0] ? leadingBlanks(days[0]) : 0), [days])

  const [selected, setSelected] = useState<string | null>(null)
  const [hoursOpen, setHoursOpen] = useState(false)
  const [start, setStart] = useState('10:00')
  const [end, setEnd] = useState('18:00')

  const selectedException = selected ? exceptionMap.get(selected) : undefined
  const error = customHoursError(start, end)
  /**
   * At the cap, only a date that ALREADY has a row can be touched — that write
   * is an update, which the server lets through. A new date would 409, so the
   * editor says so instead of offering buttons that fail.
   */
  const capReached = exceptionCount >= MAX_SCHEDULE_EXCEPTIONS && !selectedException

  const gridRef = useRef<HTMLDivElement | null>(null)
  const { headerRef, onBodyScroll, canScrollX, scrollRegionProps } = useSyncedGridScroll(
    gridRef,
    'Календарь выходных и особых часов',
  )

  function goMonth(delta: number) {
    // A per-date editor left open across a month change would be editing a date
    // that is no longer on screen. The pending-undo action itself is untouched:
    // it lives in the page's `useDeferredException` queue keyed by date, and its
    // optimistic row sits in the exceptions cache — neither is scoped to a month,
    // so paging away mid-undo neither commits nor cancels it early.
    setSelected(null)
    setHoursOpen(false)
    setMonth((m) => addMonths(m, delta))
  }

  function openDate(dateStr: string) {
    if (!editable) {
      onToggleDayOff(dateStr)
      return
    }
    const exc = exceptionMap.get(dateStr)
    setSelected(dateStr)
    setHoursOpen(exc?.type === 'CUSTOM_HOURS')
    setStart(exc?.startTime?.slice(0, 5) ?? '10:00')
    setEnd(exc?.endTime?.slice(0, 5) ?? '18:00')
  }

  return (
    <Section
      title={editable ? 'Выходные и особые часы' : 'Выходные дни'}
      description={
        editable
          ? 'Нажмите на дату — отметьте выходной или задайте особые часы на этот день'
          : 'Нажмите на дату чтобы отметить выходной'
      }
    >
      {/* Month pager. «Назад» stops at the current month because the server
          rejects a past date — offering the move and failing the write would be
          the UI promising something the API refuses. «Вперёд» has NO stop: the
          server caps the number of exceptions, never how far ahead one may be. */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          data-testid="exception-month-prev"
          onClick={() => goMonth(-1)}
          disabled={atFirstMonth}
          aria-label="Предыдущий месяц"
          className="inline-flex min-h-[var(--tap)] min-w-[var(--tap)] items-center justify-center rounded-xl border border-border-rest text-foreground transition-colors hover:bg-surface-tinted disabled:opacity-30 disabled:hover:bg-transparent"
        >
          <ChevronLeft size={18} aria-hidden />
        </button>
        <p
          data-testid="exception-month-label"
          aria-live="polite"
          className="text-sm font-semibold capitalize text-foreground"
        >
          {formatMonthLabel(month)}
        </p>
        <button
          type="button"
          data-testid="exception-month-next"
          onClick={() => goMonth(1)}
          aria-label="Следующий месяц"
          className="inline-flex min-h-[var(--tap)] min-w-[var(--tap)] items-center justify-center rounded-xl border border-border-rest text-foreground transition-colors hover:bg-surface-tinted"
        >
          <ChevronRight size={18} aria-hidden />
        </button>
      </div>

      {/*
        Sizing — measured, not guessed (see the test file for the full arithmetic).
        At 360 px: 360 − 40 (layout `px-5`) − 32 (Section `p-4`) = 288 px, i.e.
        37.7 px per column at `gap-1` — under the 44 px `--tap` floor, and the old
        `min-w-[280px]` never even reached the scroller (280 < 296). A week does
        not reflow into fewer than seven columns, but the GUTTER does: bleeding
        over the Section padding returns 32 px → 320 px, which at `gap-0.5` is
        exactly 7 × 44 + 6 × 2. So from 360 px up the grid fits real tap targets
        with no scrolling at all, and only below ~352 px is there anything to
        scroll — where it gets the calendar's treatment rather than an invisible
        overflow: the edge hint and the focusable region appear only while the
        body actually overflows (`canScrollX`).
      */}
      <div className="relative">
        <div ref={headerRef} className="overflow-hidden -mx-4 px-4 sm:mx-0 sm:px-0">
          <div className="grid grid-cols-7 gap-0.5 min-w-[320px] pb-1">
            {WEEKDAY_HEADERS.map((w) => (
              <span key={w} className="text-center text-2xs font-medium text-muted-foreground">{w}</span>
            ))}
          </div>
        </div>

        <div
          ref={gridRef}
          data-testid="exception-grid-scroller"
          onScroll={onBodyScroll}
          className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0"
          {...scrollRegionProps}
        >
          <div data-testid="exception-grid" className="grid grid-cols-7 gap-0.5 min-w-[320px]">
            {Array.from({ length: blanks }, (_, i) => (
              <span key={`blank-${i}`} data-testid="exception-spacer" aria-hidden />
            ))}
            {days.map((dateStr) => {
              const exc = exceptionMap.get(dateStr)
              const isDayOff = exc?.type === 'DAY_OFF'
              const isCustom = exc?.type === 'CUSTOM_HOURS'
              const isPast = dateStr < today
              const isToday = dateStr === today
              const hours = isCustom && exc.startTime && exc.endTime
                ? `${exc.startTime.slice(0, 5)}–${exc.endTime.slice(0, 5)}`
                : null
              const state = isDayOff ? 'Выходной' : hours ? `Особые часы ${hours}` : 'Рабочий день'
              // Deliberately NOT the same wording as `state`: the editor below
              // has buttons literally named «Рабочий день» / «Выходной» / «Особые
              // часы», and a cell whose accessible name repeated them would make
              // every by-name query in this screen ambiguous. The tooltip keeps
              // the canonical wording; the spoken name paraphrases it.
              const spoken = isDayOff ? 'выходной' : hours ? `приём ${hours}` : 'работаю как обычно'
              return (
                <button
                  key={dateStr}
                  data-testid={`exc-day-${dateStr}`}
                  onClick={() => openDate(dateStr)}
                  // The server refuses `date < today`, so an elapsed day of the
                  // current month is shown (the month is a whole month) but inert.
                  disabled={isPast}
                  aria-pressed={editable && !isPast ? dateStr === selected : undefined}
                  // The visible label is only the day number — the column header
                  // carries the weekday, which is what lets a cell shrink to the
                  // 44 px tap floor. The full date rides the accessible name.
                  aria-label={`${formatDate(dateStr)}, ${formatWeekday(dateStr)} — ${spoken}`}
                  className={cn(
                    'flex min-h-[var(--tap)] flex-col items-center justify-center rounded-xl p-1 text-xs transition-colors border',
                    isDayOff && 'bg-state-error/10 border-state-error/30 line-through text-foreground/40',
                    isCustom && 'bg-primary/8 border-primary/30 text-primary',
                    !isDayOff && !isCustom && 'border-transparent hover:bg-surface-tinted',
                    isToday && !isDayOff && !isCustom && 'border-border-rest font-semibold',
                    dateStr === selected && 'ring-2 ring-primary/40',
                    isPast && 'opacity-30 cursor-not-allowed hover:bg-transparent',
                  )}
                  title={state}
                >
                  <span className="font-medium">{Number(dateStr.slice(8))}</span>
                  {hours && <span className="text-2xs leading-tight">{hours}</span>}
                </button>
              )
            })}
          </div>
        </div>
        {canScrollX && (
          <GridEdgeHint testId="exception-grid-edge" descriptionId={scrollRegionProps['aria-describedby']} />
        )}
      </div>

      {/* Per-date editor. Inline (not a portal) so on a phone it opens right
          under the tapped date instead of a modal covering the calendar. */}
      {editable && selected && (
        <div data-testid="exception-editor" className="rounded-2xl border border-border-rest bg-surface-tinted p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-foreground">
              {formatDate(selected)}, {formatWeekday(selected)}
            </p>
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="min-h-[var(--tap)] text-xs text-muted-foreground hover:text-foreground"
            >
              Закрыть
            </button>
          </div>

          {capReached ? (
            // Say why nothing can be added rather than let the master tap into a
            // 409. Editing a date that already has a row stays available — that
            // write replaces an existing row and does not grow the count.
            <p data-testid="exception-cap-notice" className="mt-2 text-sm text-state-error">
              Достигнут предел — {MAX_SCHEDULE_EXCEPTIONS} исключений в расписании. Чтобы отметить
              новую дату, снимите отметку с другой.
            </p>
          ) : (
            <>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  disabled={!selectedException}
                  onClick={() => { onClearException!(selected); setSelected(null) }}
                  className={cn(
                    'min-h-[var(--tap)] rounded-xl border px-3 text-sm transition-colors',
                    !selectedException
                      ? 'border-primary bg-primary/8 text-primary'
                      : 'border-border-rest text-foreground hover:bg-card',
                  )}
                >
                  Рабочий день
                </button>
                <button
                  type="button"
                  onClick={() => { onSetDayOff!(selected); setSelected(null) }}
                  className={cn(
                    'min-h-[var(--tap)] rounded-xl border px-3 text-sm transition-colors',
                    selectedException?.type === 'DAY_OFF'
                      ? 'border-state-error bg-state-error/10 text-state-error'
                      : 'border-border-rest text-foreground hover:bg-card',
                  )}
                >
                  Выходной
                </button>
                <button
                  type="button"
                  onClick={() => setHoursOpen(true)}
                  className={cn(
                    'min-h-[var(--tap)] rounded-xl border px-3 text-sm transition-colors',
                    hoursOpen || selectedException?.type === 'CUSTOM_HOURS'
                      ? 'border-primary bg-primary/8 text-primary'
                      : 'border-border-rest text-foreground hover:bg-card',
                  )}
                >
                  Особые часы
                </button>
              </div>

              {hoursOpen && (
                <div className="mt-3 space-y-2">
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    {/* The range error belongs to BOTH halves — either one can be
                        the wrong end of it, so both point at the same message. */}
                    <TimeInput
                      value={start}
                      aria-label="Начало особых часов"
                      onChange={setStart}
                      step={slotStepMinutes}
                      className="w-[88px] sm:w-[100px]"
                      aria-invalid={!!error}
                      aria-describedby={error ? 'exception-hours-error' : undefined}
                    />
                    <span className="text-foreground/30 text-sm">—</span>
                    <TimeInput
                      value={end}
                      aria-label="Конец особых часов"
                      onChange={setEnd}
                      step={slotStepMinutes}
                      className="w-[88px] sm:w-[100px]"
                      aria-invalid={!!error}
                      aria-describedby={error ? 'exception-hours-error' : undefined}
                    />
                    <button
                      type="button"
                      data-testid="exception-hours-save"
                      disabled={!!error}
                      onClick={() => { onSetCustomHours!(selected, start, end); setSelected(null) }}
                      className="ml-auto min-h-[var(--tap)] rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
                    >
                      Сохранить
                    </button>
                  </div>
                  {/* announce={false}: recomputed on every time edit — assertive
                      here would interrupt on each keystroke. */}
                  <FormError id="exception-hours-error" announce={false}
                    data-testid="exception-hours-error" className="text-xs">
                    {error}
                  </FormError>
                  <p className="text-xs text-muted-foreground">
                    В этот день запись будет доступна только в указанное окно — обычное расписание не применяется.
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </Section>
  )
}
