'use client'

import { useToday } from '@/hooks/useToday'
import { cn } from '@/lib/utils'

/** "09:00:00" → "09:00" */
function trimSeconds(time: string): string {
  return time.replace(/:\d{2}$/, '')
}

/* ── Day config ──────────────────────────────────────────────────── */

const DAYS = [
  { key: 'MONDAY', name: 'Понедельник', short: 'Пн' },
  { key: 'TUESDAY', name: 'Вторник', short: 'Вт' },
  { key: 'WEDNESDAY', name: 'Среда', short: 'Ср' },
  { key: 'THURSDAY', name: 'Четверг', short: 'Чт' },
  { key: 'FRIDAY', name: 'Пятница', short: 'Пт' },
  { key: 'SATURDAY', name: 'Суббота', short: 'Сб' },
  { key: 'SUNDAY', name: 'Воскресенье', short: 'Вс' },
]

/**
 * Builds the all-caps weekday key the schedule uses (`MONDAY`, …). Returns
 * `null` until [useToday] flips post-mount: highlighting the wrong day during
 * SSR/hydration produces a hydration-mismatch warning + a momentary visual
 * flicker. Audit-2026-05-09 Phase 8.
 */
function todayKey(today: Date | null): string | null {
  if (today === null) return null
  return today.toLocaleDateString('en-US', { weekday: 'long' }).toUpperCase()
}

/* ── Types ────────────────────────────────────────────────────────── */

interface ScheduleEntry {
  dayOfWeek: string
  startTime: string
  endTime: string
}

interface ScheduleSectionProps {
  readonly schedule: ScheduleEntry[]
}

/* ── Component ────────────────────────────────────────────────────── */

export function ScheduleSection({ schedule }: ScheduleSectionProps) {
  // SSR-safe — server emits `today === null`, post-mount flips to a real Date.
  // Highlighting the row uses `today === key`; while `today` is null no row
  // gets the highlight (matches what the server renders).
  const today = todayKey(useToday())
  const scheduleMap = new Map(schedule.map(s => [s.dayOfWeek, s]))

  return (
    <section className="py-6 sm:py-8">
      <h2 className="font-display text-xl font-semibold text-foreground sm:text-2xl">
        Расписание
      </h2>

      {schedule.length === 0 ? (
        <p className="mt-6 text-center text-sm text-text-muted">
          Расписание не указано
        </p>
      ) : (
        <div className="mt-5 space-y-2">
          {DAYS.map(({ key, name }) => {
            const entry = scheduleMap.get(key)
            const isToday = key === today
            const isDayOff = !entry

            return (
              <div
                key={key}
                className={cn(
                  'flex items-center justify-between rounded-2xl px-5 py-4 transition-colors',
                  isToday && !isDayOff && 'border border-primary/15 bg-surface-tinted',
                  isToday && isDayOff && 'border border-border-rest bg-surface-base',
                  !isToday && !isDayOff && 'border border-border-rest bg-card',
                  !isToday && isDayOff && 'border border-border-rest bg-surface-base',
                )}
              >
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      'text-sm font-medium',
                      isToday && !isDayOff && 'text-primary',
                      isToday && isDayOff && 'text-text-muted',
                      !isToday && !isDayOff && 'text-foreground',
                      !isToday && isDayOff && 'text-text-muted',
                    )}
                  >
                    {name}
                  </span>
                  {isToday && (
                    <span className={cn(
                      'rounded-full px-2 py-0.5 text-2xs font-semibold',
                      isDayOff
                        ? 'bg-text-muted/10 text-text-muted'
                        : 'bg-primary/10 text-primary',
                    )}>
                      сегодня
                    </span>
                  )}
                </div>

                {entry ? (
                  <span
                    className={cn(
                      'text-sm',
                      isToday ? 'font-medium text-foreground' : 'text-text-secondary',
                    )}
                  >
                    {trimSeconds(entry.startTime)} – {trimSeconds(entry.endTime)}
                  </span>
                ) : (
                  <span className="text-sm italic text-text-placeholder">
                    Выходной
                  </span>
                )}
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
