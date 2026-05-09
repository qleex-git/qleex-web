'use client'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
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
      <div className="space-y-1">
        <p className="text-lg font-semibold">Как вас зовут?</p>
        <p className="text-sm text-text-muted">Это имя увидят мастера при записи</p>
      </div>

      <div className="space-y-4">
        <Input
          data-testid="auth-name-input"
          placeholder="Ваше имя"
          aria-label="Ваше имя"
          value={name}
          onChange={(e) => onNameChange(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !submitDisabled) { e.preventDefault(); onSubmit() } }}
          className="h-13 rounded-2xl text-center text-lg bg-surface-tinted border-0 focus-visible:ring-1"
          autoFocus // eslint-disable-line jsx-a11y/no-autofocus
        />
        <DemographicsStep value={demographics} onChange={onDemographicsChange} />
        <Button
          data-testid="auth-name-submit-btn"
          className="w-full rounded-2xl h-12 text-base font-semibold"
          disabled={submitDisabled}
          onClick={onSubmit}
        >
          {loading ? 'Сохраняем...' : 'Продолжить'}
        </Button>
      </div>
    </>
  )
}
