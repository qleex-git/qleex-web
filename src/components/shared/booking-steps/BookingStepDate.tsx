'use client'

import { useMemo, useState } from 'react'
import { cn } from '@/lib/utils'
import { ChevronLeft, ChevronRight, Zap } from 'lucide-react'
import { usePublicAvailability } from '@/hooks/usePublicAvailability'
import { useNextSlot } from '@/hooks/useMasters'
import { useToday } from '@/hooks/useToday'
import type { MasterService } from '@/types/api'

/* ── Helpers ──────────────────────────────────────────────────────── */

const DAY_LABELS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const MONTH_NAMES = [
  'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
  'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
]

function toDateStr(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function parseDate(s: string): Date {
  // Wave 11a — caller passes a `YYYY-MM-DD` string built by `formatDate`
  // above (or upstream `useToday`), so the 3-segment shape is invariant.
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y!, m! - 1, d!)
}

/* ── Types ────────────────────────────────────────────────────────── */

interface BookingStepDateProps {
  date: string
  minDate: string
  masterId?: string
  /** Selected service — gates the «nearest free slot» pin (next-slot needs a duration). */
  serviceId?: string
  /** Master-timezone time formatter, shared with the slot step. */
  formatTime?: (iso: string) => string
  className?: string
  onDateChange: (date: string) => void
  onNext: () => void
  comboServices?: MasterService[]
  selectedComboIds?: string[]
  onToggleCombo?: (id: string) => void
}

/* ── Component ────────────────────────────────────────────────────── */

export function BookingStepDate({ date, minDate, masterId, serviceId, formatTime, className, onDateChange, onNext, comboServices = [], selectedComboIds = [], onToggleCombo = () => {} }: BookingStepDateProps) {
  // F14 — `useToday()` keeps SSR / first-client-render consistent and
  // also refreshes at local midnight, so a long-lived "select date" step
  // doesn't lock the user out of today's slots after midnight.
  const todayDate = useToday()
  const today = useMemo(() => toDateStr(todayDate ?? new Date()), [todayDate])
  const minD = useMemo(() => parseDate(minDate), [minDate])

  const selected = parseDate(date || today)
  const [viewYear, setViewYear] = useState(selected.getFullYear())
  const [viewMonth, setViewMonth] = useState(selected.getMonth())

  /* Availability for visible month */
  const monthFrom = useMemo(() => `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-01`, [viewYear, viewMonth])
  const monthTo = useMemo(() => {
    const lastDay = new Date(viewYear, viewMonth + 1, 0).getDate()
    return `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`
  }, [viewYear, viewMonth])

  const { data: availability } = usePublicAvailability(masterId ?? '', monthFrom, monthTo)

  const closedDates = useMemo(() => {
    const set = new Set<string>()
    availability?.forEach(a => { if (a.status === 'CLOSED') set.add(a.date) })
    return set
  }, [availability])

  // feature #13 — days the master has filled to their daily cap. Non-bookable, but shown
  // distinctly from a day off ("занято" vs "выходной") so clients understand it's demand, not closure.
  const fullyBookedDates = useMemo(() => {
    const set = new Set<string>()
    availability?.forEach(a => { if (a.status === 'FULLY_BOOKED') set.add(a.date) })
    return set
  }, [availability])

  // «Ближайшее свободное» — surface the master's next free slot so a client can skip straight to it.
  // Gated on serviceId (next-slot needs a duration); hidden when the master has no upcoming availability.
  const { data: nextSlot } = useNextSlot(masterId ?? '', serviceId)
  const nextSlotInfo = useMemo(() => {
    if (!serviceId || !nextSlot?.startsAt) return null
    const d = new Date(nextSlot.startsAt)
    const dateStr = toDateStr(d)
    // Relative label uses the browser's day basis (matches the grid keys we jump to); the TIME uses
    // the master-tz formatTime so it reads identically to the slot list.
    const tomorrow = new Date(todayDate ?? new Date())
    tomorrow.setDate(tomorrow.getDate() + 1)
    const dayLabel = dateStr === today
      ? 'Сегодня'
      : dateStr === toDateStr(tomorrow)
        ? 'Завтра'
        : d.toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'short' })
    const timeLabel = formatTime ? formatTime(nextSlot.startsAt) : d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
    return { dateStr, year: d.getFullYear(), month: d.getMonth(), label: `${dayLabel} в ${timeLabel}` }
  }, [serviceId, nextSlot, today, todayDate, formatTime])

  /* Build calendar grid */
  const calendarDays = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1)
    let startOffset = firstDay.getDay() - 1
    if (startOffset < 0) startOffset = 6

    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()
    const cells: Array<{ date: Date; dateStr: string; inMonth: boolean }> = []

    for (let i = startOffset - 1; i >= 0; i--) {
      const d = new Date(viewYear, viewMonth, -i)
      cells.push({ date: d, dateStr: toDateStr(d), inMonth: false })
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(viewYear, viewMonth, day)
      cells.push({ date: d, dateStr: toDateStr(d), inMonth: true })
    }

    const remainder = cells.length % 7
    if (remainder > 0) {
      for (let i = 1; i <= 7 - remainder; i++) {
        const d = new Date(viewYear, viewMonth + 1, i)
        cells.push({ date: d, dateStr: toDateStr(d), inMonth: false })
      }
    }

    return cells
  }, [viewYear, viewMonth])

  function prevMonth() {
    if (viewMonth === 0) { setViewYear(viewYear - 1); setViewMonth(11) }
    else setViewMonth(viewMonth - 1)
  }

  function nextMonth() {
    if (viewMonth === 11) { setViewYear(viewYear + 1); setViewMonth(0) }
    else setViewMonth(viewMonth + 1)
  }

  const canGoPrev = new Date(viewYear, viewMonth, 1) > minD

  function handleSelectDay(dateStr: string) {
    onDateChange(dateStr)
    setTimeout(() => onNext(), 150)
  }

  function jumpToNextSlot() {
    if (!nextSlotInfo) return
    setViewYear(nextSlotInfo.year)
    setViewMonth(nextSlotInfo.month)
    handleSelectDay(nextSlotInfo.dateStr)
  }

  return (
    <div key="date" className={cn('space-y-4', className)}>
      {/* «Ближайшее свободное» fast-path — jump straight to the master's next free slot. */}
      {nextSlotInfo && (
        <button
          type="button"
          onClick={jumpToNextSlot}
          data-testid="next-slot-pin"
          className="flex w-full items-center gap-3 rounded-2xl border border-primary/20 bg-primary/5 px-4 py-3 text-left transition-colors hover:bg-primary/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Zap size={17} aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[12px] font-medium text-primary">Ближайшее свободное</span>
            <span className="block truncate text-[14px] font-semibold text-foreground">{nextSlotInfo.label}</span>
          </span>
          <ChevronRight size={18} className="shrink-0 text-primary" aria-hidden />
        </button>
      )}

      {/* Combo — add variant-less services before picking a slot so availability
          reflects the combined duration. */}
      {comboServices.length > 0 && (
        <div className="space-y-2" data-testid="combo-services">
          <p className="text-[13px] font-medium text-foreground">Добавить к записи</p>
          <div className="flex flex-wrap gap-2">
            {comboServices.map((s) => {
              const isSelected = selectedComboIds.includes(s.id)
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onToggleCombo(s.id)}
                  className={cn(
                    'rounded-full border px-3 py-1.5 text-[13px] font-medium transition-colors',
                    isSelected
                      ? 'border-primary bg-primary text-white'
                      : 'border-border-rest bg-card text-text-secondary hover:bg-surface-tinted',
                  )}
                >
                  {s.title}{s.price > 0 ? ` · ${s.price.toLocaleString('ru-RU')} ₽` : ''}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* Month navigation */}
      <div className="flex items-center justify-between">
        <button
          onClick={prevMonth}
          disabled={!canGoPrev}
          className="flex h-11 w-11 items-center justify-center rounded-full text-text-secondary transition-colors hover:bg-surface-tinted disabled:opacity-30"
          aria-label="Предыдущий месяц"
        >
          <ChevronLeft size={18} />
        </button>
        <h3 className="font-display text-[17px] font-semibold text-foreground">
          {MONTH_NAMES[viewMonth]} {viewYear}
        </h3>
        <button
          onClick={nextMonth}
          className="flex h-11 w-11 items-center justify-center rounded-full text-text-secondary transition-colors hover:bg-surface-tinted"
          aria-label="Следующий месяц"
        >
          <ChevronRight size={18} />
        </button>
      </div>

      {/* Horizontal-scroll escape hatch at narrow widths — same pattern used
          in ExceptionCalendar / TimeBlocksSection. 7 columns × h-11 cells at
          320 px viewport only leaves ~40 px per cell before gap, so we let
          the row scroll and keep cells at a comfortable tap-target size. */}
      <div className="overflow-x-auto -mx-1 px-1 sm:overflow-visible sm:mx-0 sm:px-0">
        {/* Day-of-week headers */}
        <div className="grid grid-cols-7 gap-1 min-w-[308px]">
          {DAY_LABELS.map(d => (
            <div key={d} className="py-1 text-center text-[12px] font-medium text-text-muted">
              {d}
            </div>
          ))}
        </div>

        {/* Day cells */}
        <div className="grid grid-cols-7 gap-1 min-w-[308px]">
          {calendarDays.map(({ dateStr, date: cellDate, inMonth }) => {
          const isPast = dateStr < minDate
          const isClosed = closedDates.has(dateStr)
          const isFullyBooked = fullyBookedDates.has(dateStr)
          const isDisabled = isPast || !inMonth || isClosed || isFullyBooked
          const isSelected = dateStr === date
          const isToday = dateStr === today

            return (
              <button
                key={dateStr}
                data-testid={isSelected ? 'booking-date-selected' : undefined}
                onClick={() => !isDisabled && handleSelectDay(dateStr)}
                disabled={isDisabled}
                title={isFullyBooked ? 'Всё занято' : isClosed ? 'Выходной' : undefined}
                aria-label={
                  isFullyBooked
                    ? `${cellDate.getDate()} — всё занято`
                    : isClosed
                      ? `${cellDate.getDate()} — выходной`
                      : undefined
                }
                className={cn(
                  'relative flex h-11 items-center justify-center rounded-xl text-[14px] font-medium transition-all duration-200',
                  isSelected && 'bg-primary text-white shadow-[0_2px_8px_rgba(var(--raw-violet-rgb),0.3)]',
                  !isSelected && isToday && inMonth && !isClosed && !isFullyBooked && 'border border-primary/30 text-primary',
                  !isSelected && !isToday && inMonth && !isPast && !isClosed && !isFullyBooked && 'text-foreground hover:bg-surface-tinted',
                  isClosed && inMonth && !isPast && 'text-text-placeholder/50 line-through cursor-default',
                  // Fully booked: muted amber, NO line-through (it's a working day, just full).
                  isFullyBooked && inMonth && !isPast && !isClosed && 'text-amber-600/60 cursor-default',
                  (isPast || !inMonth) && 'text-text-placeholder/30 cursor-default',
                )}
              >
                {cellDate.getDate()}
                {isToday && !isSelected && inMonth && !isClosed && !isFullyBooked && (
                  <span className="absolute bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-primary" />
                )}
                {isFullyBooked && inMonth && !isPast && (
                  <span className="absolute bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-amber-500/70" />
                )}
              </button>
            )
          })}
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center justify-center gap-4 pt-1 text-[11px] text-text-muted">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-primary" />
          Сегодня
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-text-placeholder/30" />
          Нет записи
        </span>
        {fullyBookedDates.size > 0 && (
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-500/70" />
            Занято
          </span>
        )}
      </div>
    </div>
  )
}
