import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { cn } from '@/lib/utils'
import { Section } from '@/components/master/MasterForm'
import { TimeInput } from '@/components/master/TimeInput'
import { DAYS, validateWeeklySchedule, type Schedule } from './schedule-utils'

interface ScheduleWeeklyEditorProps {
  schedule: Schedule
  onToggle: (key: string) => void
  onSetTime: (key: string, field: 'startTime' | 'endTime', value: string) => void
  /** Copy this day's hours onto every day (and enable them). Hides the bulk row when omitted. */
  onApplyToAll?: (key: string) => void
  /** Copy this day's hours onto the Mon–Fri block. Optional alongside onApplyToAll. */
  onApplyToWeekdays?: (key: string) => void
  onSave: () => void
  isSaving: boolean
}

export function ScheduleWeeklyEditor({ schedule, onToggle, onSetTime, onApplyToAll, onApplyToWeekdays, onSave, isSaving }: ScheduleWeeklyEditorProps) {
  const [confirmOpen, setConfirmOpen] = useState(false)
  // Client-side gate: block Save (and never open the destructive confirm) until
  // the schedule is valid — ≥1 working day, each enabled row end>start. Mirrors
  // the mobile editor + backend @NotEmpty/interval contract.
  const validation = validateWeeklySchedule(schedule)

  return (
    <Section title="Рабочее расписание" description="Укажите рабочие дни и часы">

      <div className="space-y-2">
        {DAYS.map(({ key, label }) => {
          // Wave 11a — `schedule[key]` is `DaySchedule | undefined` under
          // `noUncheckedIndexedAccess`; defaultSchedule() seeds every
          // DAYS.key, and every editor entry-point goes through
          // defaultSchedule (page.tsx + salon page), so a missing entry
          // here would itself be a bug worth crashing on. `!`-assert.
          const day = schedule[key]!
          return (
            <div
              key={key}
              className={cn(
                'rounded-2xl border p-4 transition-colors',
                day.enabled ? 'bg-card' : 'bg-surface-tinted/50'
              )}
            >
              <div className="flex items-center gap-3">
                {/* min-h tap area (≥44px) wraps the small 24px visual switch (a11y). */}
                <button
                  role="switch"
                  aria-checked={day.enabled}
                  aria-label={`Включить ${label}`}
                  onClick={() => onToggle(key)}
                  onKeyDown={(e) => {
                    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); onToggle(key) }
                  }}
                  className="inline-flex min-h-[var(--tap)] shrink-0 cursor-pointer items-center"
                >
                  <span
                    className={cn(
                      'relative inline-flex h-6 w-11 items-center rounded-full transition-colors',
                      day.enabled
                        ? 'bg-primary'
                        : 'bg-muted-foreground/20 ring-1 ring-inset ring-muted-foreground/10'
                    )}
                  >
                    <span
                      className={cn(
                        'pointer-events-none inline-block h-5 w-5 transform rounded-full shadow-sm transition duration-200',
                        day.enabled
                          ? 'translate-x-[22px] bg-white'
                          : 'translate-x-0.5 bg-white ring-1 ring-black/5'
                      )}
                    />
                  </span>
                </button>
                <span className={cn('text-sm font-medium w-6', !day.enabled && 'text-muted-foreground')}>
                  {label}
                </span>
                {day.enabled && (
                  // Narrower TimeInputs on phones (w-[88px]) so the row fits
                  // on 320 px viewports: toggle 44 + label 24 + gap 8 + 88 +
                  // separator 16 + 88 ≈ 268 px within p-4 card padding.
                  <div className="flex items-center gap-1.5 sm:gap-2 ml-auto">
                    <TimeInput
                      value={day.startTime}
                      aria-label={`Начало рабочего дня, ${label}`}
                      onChange={(v) => onSetTime(key, 'startTime', v)}
                      className="w-[88px] sm:w-[100px]"
                    />
                    <span className="text-foreground/30 text-sm">—</span>
                    <TimeInput
                      value={day.endTime}
                      aria-label={`Конец рабочего дня, ${label}`}
                      onChange={(v) => onSetTime(key, 'endTime', v)}
                      className="w-[88px] sm:w-[100px]"
                    />
                  </div>
                )}
                {!day.enabled && (
                  <span className="ml-auto text-xs text-muted-foreground">Выходной</span>
                )}
              </div>

              {/* Bulk-apply: copy THIS row's hours to all days / weekdays. Only on
                  enabled rows, and only when the parent wired the handlers. */}
              {day.enabled && onApplyToAll && (
                <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 pl-14 text-[12px]">
                  <span className="text-muted-foreground">Скопировать:</span>
                  <button
                    type="button"
                    onClick={() => onApplyToAll(key)}
                    aria-label={`Скопировать часы (${label}) на все дни недели`}
                    className="font-semibold text-primary hover:underline focus:outline-none focus-visible:underline"
                  >
                    на все дни
                  </button>
                  {onApplyToWeekdays && (
                    <>
                      <span aria-hidden className="text-foreground/20">·</span>
                      <button
                        type="button"
                        onClick={() => onApplyToWeekdays(key)}
                        aria-label={`Скопировать часы (${label}) на будни, Пн–Пт`}
                        className="font-semibold text-primary hover:underline focus:outline-none focus-visible:underline"
                      >
                        на будни
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>

      {/* Inline validation hint — explains WHY Save is disabled. */}
      {!validation.valid && (
        <p data-testid="schedule-validation-error" className="text-[13px] text-state-error">
          {validation.error}
        </p>
      )}

      <Button
        className="w-full rounded-2xl h-11 font-semibold"
        data-testid="schedule-save-btn"
        onClick={() => setConfirmOpen(true)}
        disabled={isSaving || !validation.valid}
      >
        {isSaving ? 'Сохраняем...' : 'Сохранить расписание'}
      </Button>

      {/* Destructive-confirm: replacing the schedule auto-cancels bookings/breaks
          that fall outside the new hours (server-side). Warn before that happens. */}
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent data-testid="schedule-confirm-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>Сохранить расписание?</AlertDialogTitle>
            <AlertDialogDescription>
              Сохранение может отменить записи вне новых рабочих часов и связанные
              повторяющиеся перерывы. Отменить это действие будет нельзя.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Отмена</AlertDialogCancel>
            <AlertDialogAction data-testid="schedule-confirm-save" onClick={() => onSave()}>
              Сохранить
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Section>
  )
}
