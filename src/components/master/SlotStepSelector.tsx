'use client'

import { useId, useState } from 'react'
import { SegmentedControl, SegmentedControlItem } from '@/components/ui/segmented-control'
import type { SlotType as WireSlotType } from '@/types/api'

/**
 * The six cadences the backend accepts. Mirrors
 * `com.qleex.common.validation.ALLOWED_SLOT_STEP_MINUTES` and the
 * `master_profiles_slot_step_minutes_check` CHECK (V83). Anything else is a 400
 * («Шаг записи должен быть одним из: 5, 10, 15, 20, 30, 60 минут»).
 */
export const SLOT_STEP_VALUES = [5, 10, 15, 20, 30, 60] as const
/** Shown up-front; the rest hide behind «Другой» so the common case is one tap. */
export const SLOT_STEP_PRIMARY = [15, 30, 60] as const
/** The step the engine used before it became per-master (`SlotEngine.DEFAULT_SLOT_STEP_MINUTES`). */
export const SLOT_STEP_DEFAULT = 15

export function isSlotStep(value: unknown): value is number {
  return typeof value === 'number' && (SLOT_STEP_VALUES as readonly number[]).includes(value)
}

/**
 * The two slot-generation strategies the backend accepts on the same endpoint.
 * Wire vocabulary ONLY — neither literal is ever shown to a master (see the copy
 * below, and the test that greps the rendered text for them).
 */
export type SlotType = WireSlotType
export const SLOT_TYPE_VALUES = ['FIXED', 'PACKED'] as const satisfies readonly SlotType[]
/** Compile-time guard: `never` here means the runtime list lost a wire literal. */
export type AssertSlotTypeListComplete =
  SlotType extends (typeof SLOT_TYPE_VALUES)[number] ? true : never
/** What the engine did before the mode existed — an even grid. */
export const SLOT_TYPE_DEFAULT: SlotType = 'FIXED'

export function isSlotType(value: unknown): value is SlotType {
  return typeof value === 'string' && (SLOT_TYPE_VALUES as readonly string[]).includes(value)
}

/** «09:00 · 09:30 · 10:00» — the first three starts a client would actually see. */
function exampleStarts(step: number, count = 3): string[] {
  return Array.from({ length: count }, (_, i) => {
    const total = 9 * 60 + i * step
    return `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
  })
}

interface SlotStepSelectorProps {
  /** Server value; `null`/undefined (profile not created yet) falls back to 15. */
  value: number | null | undefined
  onChange: (value: number) => void
  /**
   * Server value; `null`/undefined falls back to the even grid. Omit this prop
   * together with `onSlotTypeChange` to render the step control alone (the shape
   * the component had before the mode existed).
   */
  slotType?: SlotType | null
  onSlotTypeChange?: (value: SlotType) => void
  disabled?: boolean
}

/**
 * «Шаг записи» — the offset between two candidate slot starts inside a working
 * window. Masters routinely confuse it with service duration, so the copy says
 * what it is NOT, and a live example renders the actual times a client would see
 * under the current choice.
 *
 * Since the backend grew a second strategy, the component also owns the choice
 * between them — because the two settings are not independent: in the «прилипание»
 * mode the engine anchors candidates on the ends of existing bookings and the step
 * is simply not read. That has to be *stated*, not implied by a dimmer colour:
 * `aria-disabled` on the group + `aria-describedby` at the sentence that says why.
 */
export function SlotStepSelector({
  value,
  onChange,
  slotType,
  onSlotTypeChange,
  disabled,
}: SlotStepSelectorProps) {
  const current = isSlotStep(value) ? value : SLOT_STEP_DEFAULT
  const isExtra = !(SLOT_STEP_PRIMARY as readonly number[]).includes(current)
  const [showAll, setShowAll] = useState(isExtra)
  const options = showAll || isExtra ? SLOT_STEP_VALUES : SLOT_STEP_PRIMARY

  const currentType: SlotType = isSlotType(slotType) ? slotType : SLOT_TYPE_DEFAULT
  const packed = currentType === 'PACKED'
  const inactiveNoteId = `${useId()}-slot-step-inactive`

  return (
    <div className="space-y-4">
      {onSlotTypeChange && (
        <div className="space-y-2">
          <SegmentedControl
            aria-label="Как предлагать время"
            value={currentType}
            onValueChange={onSlotTypeChange}
            disabled={disabled}
          >
            <SegmentedControlItem value="FIXED">Ровная сетка</SegmentedControlItem>
            <SegmentedControlItem value="PACKED">Без окон</SegmentedControlItem>
          </SegmentedControl>

          <p data-testid="slot-type-hint" className="text-xs text-muted-foreground">
            {packed ? (
              <>
                Каждое следующее время отсчитывается от конца предыдущей записи (и перерыва
                после неё), а не от начала дня. Так между записями не остаётся{' '}
                <span className="font-medium text-foreground/70">пустых промежутков</span>, в
                которые всё равно никто не помещается.
              </>
            ) : (
              <>
                Времена идут ровно от начала рабочего дня, через выбранный ниже промежуток.
                Предсказуемый распорядок — но между двумя записями может остаться{' '}
                <span className="font-medium text-foreground/70">пустое окно</span>, если
                предыдущая закончилась не «по кругу».
              </>
            )}
          </p>

          {packed && (
            <p
              data-testid="slot-packed-empty-note"
              className="rounded-xl bg-surface-tinted px-3 py-2 text-xs text-foreground/70"
            >
              Пока в дне нет ни одной записи, клиент увидит{' '}
              <span className="font-medium text-foreground">одно время</span> — начало
              рабочего дня. Это не сбой: следующие варианты появляются от уже занятых
              часов, поэтому день «раскрывается» по мере заполнения.
            </p>
          )}
        </div>
      )}

      {/* The shared radiogroup primitive — one tab stop, arrow-key navigation.
          «Другой» stays OUTSIDE the group: it reveals options, it is not one of
          them, and a non-radio child inside a radiogroup is its own defect. */}
      <div className="flex flex-wrap items-center gap-1.5">
        <SegmentedControl
          aria-label="Шаг записи"
          aria-describedby={packed ? inactiveNoteId : undefined}
          value={current}
          onValueChange={onChange}
          disabled={disabled || packed}
        >
          {options.map((v) => (
            <SegmentedControlItem key={v} value={v} aria-label={`${v} мин`}>
              {v} мин
            </SegmentedControlItem>
          ))}
        </SegmentedControl>
        {!showAll && !isExtra && (
          <button
            type="button"
            disabled={disabled || packed}
            onClick={() => setShowAll(true)}
            className="min-h-[var(--tap)] rounded-xl px-4 text-sm font-medium text-primary transition-colors hover:bg-surface-tinted disabled:opacity-50"
          >
            Другой
          </button>
        )}
      </div>

      {packed && (
        <p
          id={inactiveNoteId}
          data-testid="slot-step-inactive"
          className="text-xs font-medium text-foreground/70"
        >
          Сейчас шаг записи не действует — время отсчитывается от конца предыдущей записи,
          а не от начала дня. Если возвращать его на ровные значения, вернётся и пустое
          окно, ради которого этот режим и выбирают. Выберите «Ровную сетку», чтобы шаг
          снова заработал.
        </p>
      )}

      <p data-testid="slot-step-hint" className="text-xs text-muted-foreground">
        Через какой промежуток клиенту предлагается следующее время записи. Это{' '}
        <span className="font-medium text-foreground/70">не длительность услуги</span> — длительность
        берётся из карточки услуги, а шаг только задаёт сетку начал.{' '}
        {/* The second question every master asks, previously unanswered — and the
            answer is reassuring, so leaving it out cost adoption for no reason.
            It is also true: the step is read by the slot engine when it proposes
            times, and nothing re-evaluates bookings that already exist. */}
        <span className="font-medium text-foreground/70">Уже существующие записи не изменятся</span> —
        меняется только сетка времени, которую видят новые клиенты.
      </p>

      {/* The example is the argument for the choice, and it changes without any
          navigation — so it has to be announced. `role="status"` +
          aria-live="polite" (same pattern as SlugEditor's availability line). */}
      <p
        data-testid="slot-step-example"
        role="status"
        aria-live="polite"
        className="text-xs text-foreground/70"
      >
        {packed ? (
          <>
            Например: предыдущий клиент уходит в 12:40 — следующему предложат 12:40 (плюс
            перерыв, если он задан), а не 13:00 «по кругу». Освободилось раньше — и время
            предложится раньше.
          </>
        ) : (
          <>Например, при шаге {current} мин клиент увидит: {exampleStarts(current).join(' · ')} …</>
        )}
      </p>
    </div>
  )
}
