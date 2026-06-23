'use client'

import { useState } from 'react'
import { Trash2, Plus, Clock } from 'lucide-react'
import { useRecurringBreaks, useCreateRecurringBreak, useDeleteRecurringBreak } from '@/hooks/useRecurringBreaks'
import { DAYS } from './schedule-utils'
import type { WeekdayKey } from '@/types/api'

const DAY_LABELS: Record<string, string> = Object.fromEntries(DAYS.map((d) => [d.key, d.label]))

/**
 * T1.5 — «Повторяющиеся перерывы». Lists the master's recurring weekly breaks and lets them add one
 * across several weekdays at once (e.g. lunch Mon–Fri). The window is subtracted from bookable slots.
 * Rendered on /master/schedule only when isRecurringBreaksEnabled() (dark-launch).
 */
export function RecurringBreaksSection() {
  const { data: breaks = [], isLoading } = useRecurringBreaks()
  const createBreak = useCreateRecurringBreak()
  const deleteBreak = useDeleteRecurringBreak()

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

  return (
    <div className="rounded-2xl border border-border-rest bg-white p-4" data-testid="recurring-breaks-section">
      <p className="text-[14px] font-semibold text-foreground">Повторяющиеся перерывы</p>
      <p className="mt-0.5 text-[12px] text-muted-foreground">
        Например, обед каждый будний день — это время не предлагается для записи.
      </p>

      {!isLoading && breaks.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {breaks.map((b) => (
            <li
              key={b.id}
              className="flex items-center justify-between gap-2 rounded-xl bg-surface-tinted px-3 py-2"
            >
              <span className="flex items-center gap-2 text-[13px] text-foreground">
                <span className="font-medium">{DAY_LABELS[b.dayOfWeek] ?? b.dayOfWeek}</span>
                <span className="text-foreground/60">
                  {b.startTime.slice(0, 5)}–{b.endTime.slice(0, 5)}
                </span>
              </span>
              <button
                type="button"
                onClick={() => deleteBreak.mutate(b.id)}
                disabled={deleteBreak.isPending}
                aria-label="Удалить перерыв"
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
                className={`flex size-9 items-center justify-center rounded-lg border text-[12px] font-medium transition-colors ${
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
          <input
            type="time"
            value={start}
            onChange={(e) => setStart(e.target.value)}
            aria-label="Начало перерыва"
            className="rounded-lg border border-border-rest px-2 py-1.5 text-[13px]"
          />
          <span className="text-foreground/50">–</span>
          <input
            type="time"
            value={end}
            onChange={(e) => setEnd(e.target.value)}
            aria-label="Конец перерыва"
            className="rounded-lg border border-border-rest px-2 py-1.5 text-[13px]"
          />
          <button
            type="button"
            onClick={submit}
            disabled={!canAdd}
            className="ml-auto flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-[13px] font-medium text-white transition-colors hover:bg-primary/90 disabled:opacity-50"
          >
            <Plus size={14} /> Добавить
          </button>
        </div>
        {!timesValid && <p className="text-[12px] text-state-error">Конец должен быть позже начала</p>}
      </div>
    </div>
  )
}
