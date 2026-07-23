'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Trash2, Plus, Clock } from 'lucide-react'
import { toast } from 'sonner'
import { useRecurringBreaks, useCreateRecurringBreak, useDeleteRecurringBreak } from '@/hooks/useRecurringBreaks'
import { TimeInput } from '@/components/master/TimeInput'
import { EmptyState } from '@/components/shared/EmptyState'
import { Card } from '@/components/ui/card'
import { FormError } from '@/components/ui/form-error'
import { DAYS } from './schedule-utils'
import type { WeekdayKey } from '@/types/api'

const DAY_LABELS: Record<string, string> = Object.fromEntries(DAYS.map((d) => [d.key, d.label]))
const UNDO_MS = 5000

/**
 * T1.5 — «Повторяющиеся перерывы». Lists the master's recurring weekly breaks and lets them add one
 * across several weekdays at once (e.g. lunch Mon–Fri). The window is subtracted from bookable slots.
 *
 * Rendered on /master/schedule behind `isRecurringBreaksEnabled()`, which is
 * **default-ON since the Фаза-4 schedule pass** — the dark-launch is over. The
 * flag survives as an emergency kill-switch only
 * (`NEXT_PUBLIC_RECURRING_BREAKS_ENABLED=false`); the authoritative gate is the
 * backend property, which 404s the endpoints regardless of the frontend.
 */
export function RecurringBreaksSection() {
  const { data: breaks = [], isLoading, isError, refetch, isFetching } = useRecurringBreaks()
  const createBreak = useCreateRecurringBreak()
  // The section owns the feedback (deferred undo below) — the hook must not
  // toast a second, un-undoable «Перерыв удалён» when the timer commits.
  const deleteBreak = useDeleteRecurringBreak({ toastOnSuccess: false })

  const [days, setDays] = useState<Set<WeekdayKey>>(new Set())
  const [start, setStart] = useState('13:00')
  const [end, setEnd] = useState('14:00')

  const toggleDay = (key: WeekdayKey) =>
    setDays((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })

  const timesValid = start < end // "HH:mm" compares chronologically when zero-padded
  const canAdd = days.size > 0 && timesValid && !createBreak.isPending

  const submit = () => {
    if (!canAdd) return
    createBreak.mutate(
      { daysOfWeek: Array.from(days), startTime: start, endTime: end },
      { onSuccess: () => setDays(new Set()) },
    )
  }

  // ── Deferred delete with undo ──
  //
  // Deleting a break OPENS that time for booking, so a mis-tap can hand out a
  // slot the master is not there for — and there was no confirmation and no way
  // back. Same shape as `useDeferredCancel` / `useDeferredException`: hide the
  // row immediately, run the DELETE only when the 5s window elapses, and let
  // undo simply drop the timer (no API call at all).
  const [hidden, setHidden] = useState<Set<string>>(new Set())
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>())
  const deleteRef = useRef(deleteBreak)
  useEffect(() => { deleteRef.current = deleteBreak })

  const unhide = useCallback((id: string) => {
    setHidden((prev) => { const next = new Set(prev); next.delete(id); return next })
  }, [])

  const commitDelete = useCallback((id: string) => {
    if (!timers.current.delete(id)) return
    // The row was hidden on a PROMISE that the server would drop the break. If
    // the DELETE fails the break is still there — blocking that window — so the
    // row has to come back. A toast beside a row that stayed hidden would
    // confirm and deny the same action at once, and the master would treat a
    // blocked window as free. (`useDeleteRecurringBreak`'s own onError says
    // «Не удалось удалить перерыв» — no second toast here, one is enough.)
    deleteRef.current.mutate(id, { onError: () => unhide(id) })
  }, [unhide])

  const undoDelete = useCallback((id: string) => {
    const timer = timers.current.get(id)
    if (!timer) return
    clearTimeout(timer)
    timers.current.delete(id)
    toast.dismiss(id)
    unhide(id)
  }, [unhide])

  const requestDelete = (id: string) => {
    if (timers.current.has(id)) return
    setHidden((prev) => new Set(prev).add(id))
    timers.current.set(id, setTimeout(() => commitDelete(id), UNDO_MS))
    toast.success('Перерыв удалён', {
      id,
      action: { label: 'Отменить', onClick: () => undoDelete(id) },
      duration: UNDO_MS,
    })
  }

  // Mount-once (everything in refs): a pending delete must be committed on a
  // real unmount rather than silently dropped when the master navigates away.
  useEffect(() => {
    const queue = timers.current
    return () => {
      for (const [id, timer] of queue) { clearTimeout(timer); deleteRef.current.mutate(id) }
      queue.clear()
    }
  }, [])

  const visibleBreaks = breaks.filter((b) => !hidden.has(b.id))

  return (
    <Card variant="flat" padding="sm" data-testid="recurring-breaks-section">
      <p className="text-sm font-semibold text-foreground">Повторяющиеся перерывы</p>
      <p className="mt-0.5 text-xs text-muted-foreground">
        Например, обед каждый будний день — это время не предлагается для записи.
      </p>

      {/*
        Three states that all used to render as NOTHING — «перерывов нет» —
        which is how a master ends up creating a duplicate of a break that is
        merely still loading, or that failed to load. Loading is a shimmer,
        failure says so and offers a retry, and «пусто» says it in words.
      */}
      {isLoading && (
        <div className="mt-3 space-y-1.5" data-testid="recurring-breaks-loading">
          <div className="h-9 w-full rounded-xl motion-shimmer" />
          <div className="h-9 w-2/3 rounded-xl motion-shimmer" />
        </div>
      )}

      {!isLoading && isError && (
        <p role="alert" data-testid="recurring-breaks-error" className="mt-3 flex flex-wrap items-center gap-2 text-sm text-state-error">
          Не удалось загрузить перерывы.
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="min-h-[var(--tap)] font-semibold text-primary hover:underline disabled:opacity-50"
          >
            {isFetching ? 'Загружаем…' : 'Повторить'}
          </button>
        </p>
      )}

      {!isLoading && !isError && visibleBreaks.length === 0 && (
        <EmptyState
          size="inline"
          title="Перерывов пока нет"
          description="Добавьте первый ниже — например, обед с 13:00 до 14:00."
          data-testid="recurring-breaks-empty"
          className="mt-3"
        />
      )}

      {!isLoading && !isError && visibleBreaks.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {visibleBreaks.map((b) => (
            <li
              key={b.id}
              className="flex items-center justify-between gap-2 rounded-xl bg-surface-tinted px-3 py-2"
            >
              <span className="flex items-center gap-2 text-sm text-foreground">
                <span className="font-medium">{DAY_LABELS[b.dayOfWeek] ?? b.dayOfWeek}</span>
                <span className="text-foreground/60">
                  {b.startTime.slice(0, 5)}–{b.endTime.slice(0, 5)}
                </span>
              </span>
              <button
                type="button"
                onClick={() => requestDelete(b.id)}
                aria-label={`Удалить перерыв ${DAY_LABELS[b.dayOfWeek] ?? b.dayOfWeek} ${b.startTime.slice(0, 5)}–${b.endTime.slice(0, 5)}`}
                className="shrink-0 rounded-lg p-1.5 text-state-error transition-colors hover:bg-state-error/10 disabled:opacity-50"
              >
                <Trash2 size={15} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 space-y-2">
        <div className="flex flex-wrap gap-1.5">
          {DAYS.map((d) => {
            const key = d.key as WeekdayKey
            const on = days.has(key)
            return (
              <button
                key={d.key}
                type="button"
                onClick={() => toggleDay(key)}
                aria-pressed={on}
                className={`flex size-9 items-center justify-center rounded-lg border text-xs font-medium transition-colors ${
                  on
                    ? 'border-primary bg-primary text-white'
                    : 'border-border-rest text-foreground hover:bg-surface-tinted'
                }`}
              >
                {d.label}
              </button>
            )
          })}
        </div>
        <div className="flex items-center gap-2">
          <Clock size={14} className="text-muted-foreground" />
          {/* TimeInput, not <input type="time"> — the native picker renders
              12h AM/PM on some iOS Safari / non-WebKit locales (see globals.css). */}
          {/* The range error belongs to BOTH halves — either end can be the
              wrong one, so both point at the same message. */}
          <TimeInput
            value={start}
            onChange={setStart}
            aria-label="Начало перерыва"
            className="w-[88px]"
            aria-invalid={!timesValid}
            aria-describedby={!timesValid ? 'recurring-break-times-error' : undefined}
          />
          <span className="text-foreground/50">–</span>
          <TimeInput
            value={end}
            onChange={setEnd}
            aria-label="Конец перерыва"
            className="w-[88px]"
            aria-invalid={!timesValid}
            aria-describedby={!timesValid ? 'recurring-break-times-error' : undefined}
          />
          <button
            type="button"
            onClick={submit}
            disabled={!canAdd}
            className="ml-auto flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-primary/90 disabled:opacity-50"
          >
            <Plus size={14} /> Добавить
          </button>
        </div>
        {/* announce={false}: recomputed on every time edit. */}
        <FormError id="recurring-break-times-error" announce={false} className="text-xs">
          {!timesValid ? 'Конец должен быть позже начала' : null}
        </FormError>
      </div>
    </Card>
  )
}
