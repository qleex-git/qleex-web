'use client'

import {
  DemographicsStep,
  type DemographicsState,
} from '@/components/auth/DemographicsStep'

interface AuthNameStepProps {
  name: string
  loading: boolean
  demographics: DemographicsState
  onNameChange: (name: string) => void
  onDemographicsChange: (next: DemographicsState) => void
  onSubmit: () => void
}

export function AuthNameStep({
  name,
  loading,
  demographics,
  onNameChange,
  onDemographicsChange,
  onSubmit,
}: AuthNameStepProps) {
  const submitDisabled = loading || !name.trim() || !demographics.birthDateValid

  return (
    <>
      {/* Warm welcome — not a clinical form */}
      <div className="space-y-2 pt-2 text-center">
        <p className="font-display text-2xl font-semibold text-foreground">
          Как вас зовут?
        </p>
        <p className="text-sm text-text-secondary">
          Это имя увидят мастера при записи
        </p>
      </div>

      <div className="space-y-5">
        <input
          data-testid="auth-name-input"
          placeholder="Ваше имя"
          aria-label="Ваше имя"
          autoComplete="name"
          value={name}
          onChange={(e) => onNameChange(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !submitDisabled) { e.preventDefault(); onSubmit() } }}
          autoFocus // eslint-disable-line jsx-a11y/no-autofocus
          className="h-14 w-full rounded-2xl border border-border-interactive bg-surface-base px-5 text-center text-lg font-medium text-foreground outline-none transition-all placeholder:text-text-placeholder focus:border-border-focus focus:shadow-[0_0_0_3px_rgba(var(--raw-violet-rgb),0.08)]"
        />

        {/* showBirthDate={false} — DOB collected on the consent step (slim
            UX 2026-05-24). Name step now only collects gender (optional)
            to avoid duplicate field. Profile-edit page keeps the default
            (true) so the user can still update DOB later. */}
        <DemographicsStep
          value={demographics}
          onChange={onDemographicsChange}
          showBirthDate={false}
        />

        <button
          data-testid="auth-name-submit-btn"
          disabled={submitDisabled}
          onClick={onSubmit}
          className="w-full rounded-full bg-primary py-3.5 text-base font-bold text-white transition-transform duration-200 hover:bg-primary/90 hover:scale-[1.02] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? 'Сохраняем...' : 'Начать'}
        </button>
      </div>
    </>
  )
}
