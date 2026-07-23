'use client'

import { useMemo, useState } from 'react'
import { addDays, differenceInCalendarDays, format, parse } from 'date-fns'
import { ru } from 'date-fns/locale'
import { Button } from '@/components/ui/button'
import { Section, Field } from '@/components/master/MasterForm'
import { SegmentedControl, SegmentedControlItem } from '@/components/ui/segmented-control'
import { TimeInput } from '@/components/master/TimeInput'
import { DatePicker } from './DatePicker'
import type { SetScheduleConfigDto } from '@/types/api'

/**
 * «Сменный / цикличный график» (Feature 4) — the master-facing editor for the
 * rotation the backend stores on `PUT /app/masters/me/schedule-config`.
 *
 * This is боль №1 for a shift-working master (2/2, сутки/трое, 5/2): the weekly
 * per-day grid cannot express «работаю 2 дня, отдыхаю 2» because the working
 * days walk across the week. The rotation is: N рабочих дней, затем M выходных,
 * repeating from a first-working-day anchor, with a single working-hours window.
 *
 * Times are `HH:mm` (the same shape the weekly grid and recurring breaks send —
 * the backend `LocalTime` parse accepts it); dates are `yyyy-MM-dd` (LocalDate).
 * The server returns times as `HH:mm:ss`, so the parent slices to 5 chars before
 * handing them in.
 */

/** The five common rotations shown up-front (benchmark: YClients «Посменный», DIKIDI «Цикличный»). */
export const CYCLE_PRESETS: ReadonlyArray<{ work: number; off: number }> = [
  { work: 2, off: 2 },
  { work: 1, off: 1 },
  { work: 1, off: 2 },
  { work: 3, off: 3 },
  { work: 5, off: 2 },
]

/** Backend `@Min(1)/@Max(31)` on work, `@Min(0)/@Max(31)` on off. */
const WORK_MIN = 1
const OFF_MIN = 0
const DAYS_MAX = 31
const PREVIEW_DAYS = 14

export interface CyclePreviewDay {
  date: string
  /** `false` before the anchor — the rotation hasn't started yet. */
  started: boolean
  working: boolean
}

/**
 * Which of the next `count` days (from `fromDate`) are working under a rotation
 * of `workDays` on / `offDays` off anchored at `anchorDate`. Pure + exported so
 * the preview is unit-testable without rendering.
 *
 * `differenceInCalendarDays` (not a raw ms subtraction) keeps the day index
 * correct across a DST boundary.
 */
export function buildCyclePreview(
  anchorDate: string,
  workDays: number,
  offDays: number,
  fromDate: string,
  count: number = PREVIEW_DAYS,
): CyclePreviewDay[] {
  const cycleLen = workDays + offDays
  if (cycleLen <= 0) return []
  const anchor = parse(anchorDate, 'yyyy-MM-dd', new Date())
  const from = parse(fromDate, 'yyyy-MM-dd', new Date())
  const out: CyclePreviewDay[] = []
  for (let i = 0; i < count; i++) {
    const d = addDays(from, i)
    const diff = differenceInCalendarDays(d, anchor)
    const started = diff >= 0
    const pos = ((diff % cycleLen) + cycleLen) % cycleLen
    out.push({ date: format(d, 'yyyy-MM-dd'), started, working: started && pos < workDays })
  }
  return out
}

export interface CyclicScheduleEditorInitial {
  cycleWorkDays?: number | null
  cycleOffDays?: number | null
  cycleAnchorDate?: string | null
  cycleStartTime?: string | null
  cycleEndTime?: string | null
  scheduleEffectiveFrom?: string | null
  scheduleEffectiveTo?: string | null
}

interface CyclicScheduleEditorProps {
  initial: CyclicScheduleEditorInitial
  /** Today as `yyyy-MM-dd` (SSR-safe from the parent's `useToday`). */
  today: string
  onSave: (payload: SetScheduleConfigDto) => void
  isSaving: boolean
}

function presetIndexOf(work: number, off: number): number {
  return CYCLE_PRESETS.findIndex((p) => p.work === work && p.off === off)
}

function NumberStepper({
  value,
  min,
  onChange,
  ariaLabel,
}: {
  value: number
  min: number
  onChange: (next: number) => void
  ariaLabel: string
}) {
  return (
    <div className="inline-flex items-center gap-2">
      <button
        type="button"
        aria-label={`${ariaLabel}: меньше`}
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
        className="flex h-11 w-11 items-center justify-center rounded-xl border border-border-rest bg-surface-base text-lg font-semibold text-foreground transition-colors hover:border-primary/40 disabled:opacity-40"
      >
        −
      </button>
      <span
        aria-live="polite"
        aria-label={`${ariaLabel}: ${value}`}
        className="min-w-8 text-center text-base font-semibold text-foreground"
      >
        {value}
      </span>
      <button
        type="button"
        aria-label={`${ariaLabel}: больше`}
        disabled={value >= DAYS_MAX}
        onClick={() => onChange(Math.min(DAYS_MAX, value + 1))}
        className="flex h-11 w-11 items-center justify-center rounded-xl border border-border-rest bg-surface-base text-lg font-semibold text-foreground transition-colors hover:border-primary/40 disabled:opacity-40"
      >
        +
      </button>
    </div>
  )
}

export function CyclicScheduleEditor({ initial, today, onSave, isSaving }: CyclicScheduleEditorProps) {
  const [work, setWork] = useState<number>(
    typeof initial.cycleWorkDays === 'number' ? initial.cycleWorkDays : CYCLE_PRESETS[0]!.work,
  )
  const [off, setOff] = useState<number>(
    typeof initial.cycleOffDays === 'number' ? initial.cycleOffDays : CYCLE_PRESETS[0]!.off,
  )
  // Custom mode is on when the saved pair matches no preset (and a pair exists).
  const [custom, setCustom] = useState<boolean>(
    typeof initial.cycleWorkDays === 'number' &&
      typeof initial.cycleOffDays === 'number' &&
      presetIndexOf(initial.cycleWorkDays, initial.cycleOffDays) === -1,
  )

  const [start, setStart] = useState<string>(initial.cycleStartTime || '09:00')
  const [end, setEnd] = useState<string>(initial.cycleEndTime || '18:00')
  const [anchor, setAnchor] = useState<string>(initial.cycleAnchorDate || '')

  const hasValidity = !!(initial.scheduleEffectiveFrom || initial.scheduleEffectiveTo)
  const [showValidity, setShowValidity] = useState<boolean>(hasValidity)
  const [effFrom, setEffFrom] = useState<string>(initial.scheduleEffectiveFrom || '')
  const [effTo, setEffTo] = useState<string>(initial.scheduleEffectiveTo || '')

  const activePreset = custom ? -1 : presetIndexOf(work, off)

  function selectPreset(index: number) {
    const p = CYCLE_PRESETS[index]
    if (!p) return
    setCustom(false)
    setWork(p.work)
    setOff(p.off)
  }

  // Anchor may legitimately be in the past for an already-running rotation, so
  // never block re-selecting a saved past date; forward-only otherwise.
  const anchorMin = anchor && anchor < today ? anchor : today

  const timesValid = start < end // zero-padded "HH:mm" compares chronologically
  const canSave =
    work >= WORK_MIN &&
    off >= OFF_MIN &&
    !!anchor &&
    timesValid &&
    (!showValidity || !effFrom || !effTo || effFrom <= effTo)

  const preview = useMemo(
    // Base the preview on the anchor when it's in the future — otherwise a far-future anchor
    // renders 14 blank "not started" cells that show the master nothing useful.
    () => (anchor ? buildCyclePreview(anchor, work, off, anchor > today ? anchor : today) : []),
    [anchor, work, off, today],
  )

  function handleSave() {
    if (!canSave) return
    onSave({
      scheduleType: 'CYCLIC',
      cycleWorkDays: work,
      cycleOffDays: off,
      cycleAnchorDate: anchor,
      cycleStartTime: start,
      cycleEndTime: end,
      // Validity is optional — send null to clear when the master turned it off.
      scheduleEffectiveFrom: showValidity ? effFrom || null : null,
      scheduleEffectiveTo: showValidity ? effTo || null : null,
    })
  }

  return (
    <Section
      title="Сменный график"
      description="Рабочие дни повторяются циклом, а не привязаны к дням недели — удобно для графиков 2/2, сутки через трое и подобных."
    >
      <div className="space-y-6">
        {/* Rotation note — the weekly grid is intentionally hidden while this is on. */}
        <p className="rounded-xl border border-border-rest bg-surface-tinted px-4 py-2.5 text-sm text-foreground/70">
          Пока включён сменный график, рабочие дни задаёт цикл ниже, а не сетка «По дням недели».
          Чтобы вернуться к обычной неделе, переключите тип графика выше.
        </p>

        {/* Preset rotations */}
        <Field label="Схема">
          <div className="flex flex-wrap items-center gap-1.5">
            <SegmentedControl
              aria-label="Схема смен"
              value={activePreset === -1 ? null : `${work}/${off}`}
              onValueChange={(v) => {
                const idx = CYCLE_PRESETS.findIndex((p) => `${p.work}/${p.off}` === v)
                if (idx >= 0) selectPreset(idx)
              }}
              disabled={isSaving}
            >
              {CYCLE_PRESETS.map((p) => (
                <SegmentedControlItem
                  key={`${p.work}/${p.off}`}
                  value={`${p.work}/${p.off}`}
                  aria-label={`${p.work} через ${p.off}`}
                >
                  {p.work}/{p.off}
                </SegmentedControlItem>
              ))}
            </SegmentedControl>
            <button
              type="button"
              onClick={() => setCustom(true)}
              disabled={isSaving}
              aria-pressed={custom}
              className={
                custom
                  ? 'min-h-[var(--tap)] rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50'
                  : 'min-h-[var(--tap)] rounded-xl px-4 text-sm font-medium text-primary transition-colors hover:bg-surface-tinted disabled:opacity-50'
              }
            >
              Своя схема
            </button>
          </div>
        </Field>

        {/* Custom work/off day counts */}
        {custom && (
          <div className="flex flex-col gap-4 sm:flex-row" data-testid="cyclic-custom-scheme">
            <Field label="Рабочих дней" className="flex-1">
              <NumberStepper value={work} min={WORK_MIN} onChange={setWork} ariaLabel="Рабочих дней" />
            </Field>
            <Field label="Выходных дней" className="flex-1">
              <NumberStepper value={off} min={OFF_MIN} onChange={setOff} ariaLabel="Выходных дней" />
            </Field>
          </div>
        )}

        {/* Working hours */}
        <Field label="Рабочие часы">
          <div className="flex items-center gap-2">
            <TimeInput
              value={start}
              onChange={setStart}
              aria-label="Начало рабочего дня"
              className="w-[104px]"
              aria-invalid={!timesValid}
              aria-describedby={!timesValid ? 'cyclic-hours-error' : undefined}
            />
            <span className="text-foreground/50">–</span>
            <TimeInput
              value={end}
              onChange={setEnd}
              aria-label="Конец рабочего дня"
              className="w-[104px]"
              aria-invalid={!timesValid}
              aria-describedby={!timesValid ? 'cyclic-hours-error' : undefined}
            />
          </div>
          <p className="mt-1 text-xs text-text-muted">
            Часы — в пределах одних суток. Ночные смены через полночь пока не поддерживаются.
          </p>
          {!timesValid && (
            <p id="cyclic-hours-error" role="alert" className="mt-1 text-xs text-state-error">
              Конец рабочего дня должен быть позже начала
            </p>
          )}
        </Field>

        {/* Anchor — first working day of the cycle */}
        <Field label="Первый рабочий день">
          <DatePicker
            value={anchor}
            min={anchorMin}
            onChange={setAnchor}
            placeholder="Выберите дату старта цикла"
            aria-label="Первый рабочий день цикла"
            disabled={isSaving}
          />
          <p className="mt-1 text-xs text-muted-foreground">
            От этой даты отсчитывается цикл. Например, при схеме 2/2 это первый из двух рабочих дней.
          </p>
        </Field>

        {/* Optional validity period */}
        <div className="space-y-3">
          {!showValidity ? (
            <button
              type="button"
              onClick={() => setShowValidity(true)}
              className="min-h-[var(--tap)] text-sm font-medium text-primary transition-colors hover:underline"
            >
              + Задать срок действия графика
            </button>
          ) : (
            <div className="space-y-3" data-testid="cyclic-validity">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-foreground">Срок действия</span>
                <button
                  type="button"
                  onClick={() => {
                    setShowValidity(false)
                    setEffFrom('')
                    setEffTo('')
                  }}
                  className="min-h-[var(--tap)] text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  Убрать
                </button>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row">
                <Field label="С" className="flex-1">
                  <DatePicker
                    value={effFrom}
                    min={today}
                    onChange={setEffFrom}
                    aria-label="График действует с"
                  />
                </Field>
                <Field label="По" className="flex-1">
                  <DatePicker
                    value={effTo}
                    min={effFrom || today}
                    onChange={setEffTo}
                    aria-label="График действует по"
                  />
                </Field>
              </div>
              <p className="text-xs text-muted-foreground">
                Необязательно. Вне этого периода сменный график не применяется.
              </p>
            </div>
          )}
        </div>

        {/* Preview of the next two weeks */}
        {anchor && (
          <div className="space-y-2" data-testid="cyclic-preview">
            <p className="text-sm font-medium text-foreground">Первые 2 недели цикла</p>
            <div className="flex flex-wrap gap-1.5">
              {preview.map((d) => {
                const day = parse(d.date, 'yyyy-MM-dd', new Date())
                return (
                  <div
                    key={d.date}
                    data-working={d.working}
                    className={
                      d.working
                        ? 'flex min-w-14 flex-col items-center rounded-xl bg-primary/10 px-2 py-1.5 text-primary'
                        : 'flex min-w-14 flex-col items-center rounded-xl bg-surface-tinted px-2 py-1.5 text-muted-foreground'
                    }
                  >
                    <span className="text-2xs uppercase">{format(day, 'EEEEEE', { locale: ru })}</span>
                    <span className="text-sm font-semibold">{format(day, 'd')}</span>
                    <span className="text-2xs">{d.working ? 'раб.' : 'вых.'}</span>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        <Button className="w-full rounded-xl" onClick={handleSave} disabled={!canSave || isSaving}>
          {isSaving ? 'Сохраняем…' : 'Сохранить сменный график'}
        </Button>
      </div>
    </Section>
  )
}
