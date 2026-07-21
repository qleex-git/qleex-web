import { useId, useState } from 'react'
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
import { Plus, X } from 'lucide-react'
import { DAYS, validateWeeklySchedule, dayIntervals, canAddInterval, type Schedule } from './schedule-utils'

/** «записи» / «запись» — ru plural for the confirm title. */
function pluralBookings(n: number): string {
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return 'запись'
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'записи'
  return 'записей'
}

/**
 * What saving THIS schedule will cost the master, already resolved by the
 * parent (it owns the booking query and the master's timezone).
 *
 * `undefined` means «not known» — the editor then states the RULE («записи вне
 * новых часов будут отменены») instead of guessing a number, and always
 * confirms. A defined value is a promise that `labels` enumerates every booking
 * inside `horizonDays`; an empty `labels` therefore means «nothing to lose» and
 * the confirm dialog is skipped entirely rather than shown with nothing in it.
 */
export interface ScheduleSaveImpact {
  /** Preformatted «24 июл, 10:00 — Анна» lines (see `formatAffectedBooking`). */
  labels: string[]
  /** How far ahead `labels` was computed — the copy must not overclaim beyond it. */
  horizonDays: number
}

interface ScheduleWeeklyEditorBaseProps {
  schedule: Schedule
  onToggle: (key: string) => void
  onSetTime: (key: string, field: 'startTime' | 'endTime', value: string) => void
  /** Copy one day's hours onto every day (and enable them). Hides the copy control when omitted. */
  onApplyToAll?: (key: string) => void
  /** Copy one day's hours onto the Mon–Fri block. Optional alongside onApplyToAll. */
  onApplyToWeekdays?: (key: string) => void
  onSave: () => void
  isSaving: boolean
  /** See {@link ScheduleSaveImpact}. Omit only when the parent genuinely cannot compute it. */
  impact?: ScheduleSaveImpact
  /**
   * Spacing of the TimeInput presets — the master's «шаг записи», so the times
   * offered are the times a client can actually be given. Omitted → the
   * component default (30) applies, which is what the salon editors want (they
   * edit someone else's day and have no step to follow).
   */
  slotStepMinutes?: number
}

/**
 * Split-day capability, declared EXPLICITLY.
 *
 * It used to be inferred (`splitEnabled = !!onAddInterval`), so a consumer that
 * forgot one handler silently lost the whole feature with nothing in the type to
 * say so. Same fix Фаза 2 applied to `EmptyState`: make the contract provable.
 * `splitDay` requires all three handlers, and its absence forbids all three —
 * there is no half-wired state left to reach.
 */
type ScheduleWeeklyEditorSplitProps =
  | {
      splitDay: true
      onAddInterval: (key: string) => void
      onRemoveInterval: (key: string, index: number) => void
      /** Edit any window by index (0 = the primary pair). */
      onSetIntervalTime: (key: string, index: number, field: 'startTime' | 'endTime', value: string) => void
    }
  | {
      splitDay?: false
      onAddInterval?: never
      onRemoveInterval?: never
      onSetIntervalTime?: never
    }

type ScheduleWeeklyEditorProps = ScheduleWeeklyEditorBaseProps & ScheduleWeeklyEditorSplitProps

export function ScheduleWeeklyEditor({
  schedule,
  onToggle,
  onSetTime,
  onApplyToAll,
  onApplyToWeekdays,
  splitDay,
  onAddInterval,
  onRemoveInterval,
  onSetIntervalTime,
  onSave,
  isSaving,
  impact,
  slotStepMinutes,
}: ScheduleWeeklyEditorProps) {
  const [confirmOpen, setConfirmOpen] = useState(false)
  const errorId = useId()
  const noRoomId = useId()
  // Client-side gate: block Save (and never open the destructive confirm) until
  // the schedule is valid — ≥1 working day, each enabled row end>start. Mirrors
  // the mobile editor + backend @NotEmpty/interval contract.
  const validation = validateWeeklySchedule(schedule)
  const splitEnabled = splitDay === true

  const enabledKeys = DAYS.filter(({ key }) => schedule[key]?.enabled).map(({ key }) => key)
  const [copySourceRaw, setCopySource] = useState<string | null>(null)
  // The picked source can go away (the master turns that day off) — fall back to
  // the first working day instead of copying from a day that no longer exists.
  const copySource = copySourceRaw && enabledKeys.includes(copySourceRaw) ? copySourceRaw : enabledKeys[0]

  /**
   * Nothing to lose → don't ask. The dialog exists to warn about cancellations;
   * with a known-empty impact there are none, and a confirm that always fires
   * teaches the master to click through the one that matters.
   */
  function requestSave() {
    if (impact && impact.labels.length === 0) onSave()
    else setConfirmOpen(true)
  }

  /** Wire aria only onto the ONE window the message is about. */
  function fieldProps(dayKey: string, intervalIndex: number) {
    const hit = validation.field?.dayKey === dayKey && validation.field.intervalIndex === intervalIndex
    return hit ? { 'aria-invalid': true, 'aria-describedby': errorId } : {}
  }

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
          const intervals = dayIntervals(day)
          // Index 0 lives in the header row; anything beyond it is an extra window.
          const setIntervalTime = (index: number, field: 'startTime' | 'endTime', value: string) =>
            onSetIntervalTime ? onSetIntervalTime(key, index, field, value) : onSetTime(key, field, value)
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
                      onChange={(v) => setIntervalTime(0, 'startTime', v)}
                      step={slotStepMinutes}
                      className="w-[88px] sm:w-[100px]"
                      {...fieldProps(key, 0)}
                    />
                    <span className="text-foreground/30 text-sm">—</span>
                    <TimeInput
                      value={day.endTime}
                      aria-label={`Конец рабочего дня, ${label}`}
                      onChange={(v) => setIntervalTime(0, 'endTime', v)}
                      step={slotStepMinutes}
                      className="w-[88px] sm:w-[100px]"
                      {...fieldProps(key, 0)}
                    />
                  </div>
                )}
                {!day.enabled && (
                  <span className="ml-auto text-xs text-muted-foreground">Выходной</span>
                )}
              </div>

              {/* Split day — extra windows (обед посреди дня / вечерняя смена).
                  Each renders the same TimeInput pair as the header row plus a
                  remove control; index is offset by the primary window. */}
              {day.enabled && splitEnabled && intervals.slice(1).map((iv, i) => {
                const index = i + 1
                return (
                  <div key={index} className="mt-2 flex items-center gap-1.5 pl-14 sm:gap-2">
                    <TimeInput
                      value={iv.startTime}
                      aria-label={`Начало интервала ${index + 1}, ${label}`}
                      onChange={(v) => setIntervalTime(index, 'startTime', v)}
                      step={slotStepMinutes}
                      className="w-[88px] sm:w-[100px]"
                      {...fieldProps(key, index)}
                    />
                    <span className="text-foreground/30 text-sm">—</span>
                    <TimeInput
                      value={iv.endTime}
                      aria-label={`Конец интервала ${index + 1}, ${label}`}
                      onChange={(v) => setIntervalTime(index, 'endTime', v)}
                      step={slotStepMinutes}
                      className="w-[88px] sm:w-[100px]"
                      {...fieldProps(key, index)}
                    />
                    {onRemoveInterval && (
                      <button
                        type="button"
                        aria-label={`Удалить интервал ${index + 1} (${label})`}
                        onClick={() => onRemoveInterval(key, index)}
                        className="ml-1 inline-flex size-11 shrink-0 items-center justify-center rounded-xl text-foreground/40 transition-colors hover:bg-state-error/10 hover:text-state-error"
                      >
                        <X size={15} />
                      </button>
                    )}
                  </div>
                )
              })}

              {/* «+ интервал» — a day can hold several bookable windows; the PUT
                  payload is a flat slot list, so N windows = N rows for that day.
                  Rendered even when there is no room left: a control that vanishes
                  reads as «сломалось», so it stays, disabled, and says why. */}
              {day.enabled && splitEnabled && (
                <div className="mt-2 ml-14 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <button
                    type="button"
                    aria-label={`Добавить интервал (${label})`}
                    disabled={!canAddInterval(day)}
                    aria-describedby={canAddInterval(day) ? undefined : noRoomId}
                    onClick={() => onAddInterval!(key)}
                    className="inline-flex min-h-[var(--tap)] items-center gap-1 text-xs font-semibold text-primary hover:underline focus:outline-none focus-visible:underline disabled:text-foreground/30 disabled:no-underline disabled:hover:no-underline"
                  >
                    <Plus size={13} /> Добавить интервал
                  </button>
                  {!canAddInterval(day) && (
                    <span id={noRoomId} className="text-xs text-muted-foreground">
                      В этом дне не осталось места — сдвиньте конец последнего интервала пораньше
                    </span>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>

      {/*
        Copying hours is ONE secondary control, not a row repeated under every
        day. Under each row it read as «эти часы и есть все дни», which is the
        exact misunderstanding of per-day scheduling the audit named. Here the
        source day is chosen explicitly, so the action states what it copies
        from and where.
      */}
      {onApplyToAll && copySource && (
        <div
          data-testid="schedule-copy-hours"
          className="flex flex-wrap items-center gap-2 rounded-2xl border border-dashed border-border-rest px-3 py-2.5 text-xs"
        >
          {/* The select is NESTED in its label (not merely `htmlFor`-linked):
              jsx-a11y/label-has-for requires both here, and nesting is the form
              that cannot drift when an id is refactored. */}
          <label htmlFor={`${errorId}-copy-src`} className="flex items-center gap-2 text-muted-foreground">
            Скопировать часы
            <select
              id={`${errorId}-copy-src`}
              aria-label="День-источник"
              value={copySource}
              onChange={(e) => setCopySource(e.target.value)}
              className="min-h-[var(--tap)] rounded-xl border border-border-rest bg-surface-base px-2 text-xs font-medium text-foreground"
            >
              {DAYS.filter(({ key }) => enabledKeys.includes(key)).map(({ key, label }) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => onApplyToAll(copySource)}
            aria-label={`Скопировать часы (${DAYS.find((d) => d.key === copySource)?.label}) на все дни недели`}
            className="min-h-[var(--tap)] font-semibold text-primary hover:underline focus:outline-none focus-visible:underline"
          >
            на все дни
          </button>
          {onApplyToWeekdays && (
            <>
              <span aria-hidden className="text-foreground/20">·</span>
              <button
                type="button"
                onClick={() => onApplyToWeekdays(copySource)}
                aria-label={`Скопировать часы (${DAYS.find((d) => d.key === copySource)?.label}) на будни, Пн–Пт`}
                className="min-h-[var(--tap)] font-semibold text-primary hover:underline focus:outline-none focus-visible:underline"
              >
                на будни
              </button>
            </>
          )}
        </div>
      )}

      {/* Inline validation hint — explains WHY Save is disabled. `role="alert"`
          (the ui/form-error convention) so it is ANNOUNCED, and the offending
          TimeInput points at it via aria-describedby: a screen-reader user who
          types 18:00–09:00 now hears the problem at the field, not never. */}
      {!validation.valid && (
        <p id={errorId} role="alert" data-testid="schedule-validation-error" className="text-sm text-state-error">
          {validation.error}
        </p>
      )}

      <Button
        className="w-full rounded-2xl h-11 font-semibold"
        data-testid="schedule-save-btn"
        onClick={requestSave}
        disabled={isSaving || !validation.valid}
      >
        {isSaving ? 'Сохраняем...' : 'Сохранить расписание'}
      </Button>

      {/*
        Destructive-confirm. It used to say the save «МОЖЕТ отменить записи» —
        the worst of both worlds: frightening, and silent about what is at
        stake. Now it either lists the bookings by name and time, or (impact
        unknown) states the rule as a fact without inventing a number.
        Recurring booking SERIES that stop fitting are cancelled too and are not
        enumerable here, so they are named separately rather than counted.
      */}
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent data-testid="schedule-confirm-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {impact && impact.labels.length > 0
                ? `Отменить ${impact.labels.length} ${pluralBookings(impact.labels.length)}?`
                : 'Сохранить расписание?'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {impact && impact.labels.length > 0 ? (
                <>
                  Эти записи не попадают в новые рабочие часы и будут отменены — клиенты
                  получат уведомление. Отменить это действие будет нельзя.
                </>
              ) : (
                <>
                  Записи, которые не попадут в новые рабочие часы, будут отменены, вместе
                  с повторяющимися сериями записей на это время. Отменить это действие
                  будет нельзя.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>

          {impact && impact.labels.length > 0 && (
            <ul data-testid="schedule-impact-list" className="max-h-48 space-y-1 overflow-y-auto text-sm text-foreground">
              {impact.labels.map((line) => (
                <li key={line} className="rounded-lg bg-surface-tinted px-2.5 py-1.5">{line}</li>
              ))}
            </ul>
          )}

          {impact && (
            <p className="text-xs text-muted-foreground">
              Проверены записи на ближайшие {impact.horizonDays} дн. Повторяющиеся серии
              записей считаются отдельно и здесь не перечислены.
            </p>
          )}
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
