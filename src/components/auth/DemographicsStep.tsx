'use client'

import { useMemo } from 'react'
import { cn } from '@/lib/utils'
import { useToday } from '@/hooks/useToday'
import { isAdult } from '@/lib/age'

export type Gender = 'NOT_SPECIFIED' | 'MALE' | 'FEMALE'

export interface DemographicsState {
  gender: Gender
  birthDate: string | null
  birthDateValid: boolean
}

interface Props {
  value: DemographicsState
  onChange: (next: DemographicsState) => void
  /**
   * Hide the birthDate input when the caller already collected it
   * elsewhere — e.g. the slim consent step on registration captures DOB
   * before this name step renders, so re-showing the field here would be
   * a duplicate. Defaults to `true` for back-compat with `/profile/edit`
   * where DemographicsStep is still the DOB editor.
   */
  showBirthDate?: boolean
}

const GENDER_OPTIONS: Array<{ value: Gender; label: string }> = [
  { value: 'NOT_SPECIFIED', label: 'Не указано' },
  { value: 'FEMALE', label: 'Женский' },
  { value: 'MALE', label: 'Мужской' },
]

/**
 * Optional demographics collected after OTP verify (in the registration name
 * step). Birth date is optional but validated to be 18+ when set — backend
 * rejects sub-18 declared birth dates as well, so this is defense in depth.
 *
 * Gender defaults to NOT_SPECIFIED — РФ social context discourages forcing
 * a binary choice and our enum has no third option in MVP.
 */
export function DemographicsStep({ value, onChange, showBirthDate = true }: Props) {
  // F14 — `useToday()` for SSR safety; fall back to a frozen Date if the
  // hook hasn't flipped yet (first render). The min/max DoB derivations
  // below are stable across that flip — diff = 18 / 100 years either way.
  const todayHook = useToday()
  const today = useMemo(() => todayHook ?? new Date(), [todayHook])
  const maxDate = useMemo(() => {
    const d = new Date(today)
    d.setFullYear(d.getFullYear() - 18)
    return d.toISOString().slice(0, 10)
  }, [today])
  const minDate = useMemo(() => {
    const d = new Date(today)
    d.setFullYear(d.getFullYear() - 100)
    return d.toISOString().slice(0, 10)
  }, [today])

  function setGender(gender: Gender) {
    onChange({ ...value, gender })
  }

  function setBirthDate(birthDate: string | null) {
    const trimmed = birthDate?.trim() || null
    onChange({
      ...value,
      birthDate: trimmed,
      birthDateValid: trimmed === null || isAdult(trimmed, today),
    })
  }

  return (
    <div className="space-y-5">
      {/* Native radio group — proper ARIA semantics for mutually exclusive
          selection. Pill style is rendered via CSS on the labels. */}
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-foreground">Пол (опционально)</legend>
        <div
          role="radiogroup"
          aria-label="Пол"
          className="flex gap-1 rounded-full bg-surface-tinted p-1"
        >
          {GENDER_OPTIONS.map((opt) => {
            const checked = value.gender === opt.value
            const inputId = `demographics-gender-${opt.value.toLowerCase()}`
            return (
              <label
                key={opt.value}
                htmlFor={inputId}
                className={cn(
                  'flex-1 cursor-pointer rounded-full py-2 text-center text-xs font-medium transition-all',
                  checked
                    ? 'bg-primary text-white shadow-sm'
                    : 'text-text-secondary hover:text-foreground',
                )}
              >
                <input
                  id={inputId}
                  data-testid={inputId}
                  type="radio"
                  name="demographics-gender"
                  value={opt.value}
                  checked={checked}
                  onChange={() => setGender(opt.value)}
                  className="sr-only"
                  aria-label={opt.label}
                />
                {opt.label}
              </label>
            )
          })}
        </div>
      </fieldset>

      {showBirthDate && (
        <div className="space-y-2">
          <label htmlFor="birth-date-input" className="block text-sm font-medium text-foreground">
            <span>Дата рождения (опционально)</span>
            <input
              id="birth-date-input"
              data-testid="demographics-birth-date"
              type="date"
              min={minDate}
              max={maxDate}
              aria-label="Дата рождения"
              aria-invalid={!value.birthDateValid}
              aria-describedby={!value.birthDateValid ? 'birth-date-error' : undefined}
              value={value.birthDate ?? ''}
              onChange={(e) => setBirthDate(e.target.value)}
              className={cn(
                'mt-2 h-12 w-full rounded-xl border bg-surface-base px-3 text-sm outline-none transition-all',
                value.birthDateValid
                  ? 'border-border-interactive focus:border-border-focus'
                  : 'border-state-error focus:border-state-error',
              )}
            />
          </label>
          {!value.birthDateValid && (
            <p
              id="birth-date-error"
              role="alert"
              className="text-xs text-state-error"
            >
              Сервис доступен с 18 лет.
            </p>
          )}
        </div>
      )}
    </div>
  )
}

// `isAdult` moved to @/lib/age (shared with AuthConsentStep + age.test.ts).
// The implementation now uses date-fns/differenceInYears which correctly
// handles leap-year DOB Feb 29 per ГК ст.192.

export const initialDemographicsState: DemographicsState = {
  gender: 'NOT_SPECIFIED',
  birthDate: null,
  birthDateValid: true,
}
