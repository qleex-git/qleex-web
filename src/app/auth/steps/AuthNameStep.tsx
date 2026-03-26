'use client'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

interface AuthNameStepProps {
  name: string
  loading: boolean
  onNameChange: (name: string) => void
  onSubmit: () => void
}

export function AuthNameStep({ name, loading, onNameChange, onSubmit }: AuthNameStepProps) {
  return (
    <>
      <div className="space-y-1">
        <p className="text-lg font-semibold font-display">Как вас зовут?</p>
        <p className="text-sm text-muted-foreground">Это имя увидят мастера при записи</p>
      </div>

      <div className="space-y-4">
        <Input
          data-testid="auth-name-input"
          placeholder="Ваше имя"
          aria-label="Ваше имя"
          value={name}
          onChange={(e) => onNameChange(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); onSubmit() } }}
          className="h-13 rounded-2xl text-center text-lg bg-muted/40 border-0 focus-visible:ring-[3px] focus-visible:ring-ring/50"
          autoFocus
        />
        <Button
          data-testid="auth-name-submit-btn"
          className="w-full rounded-2xl h-12 text-base font-semibold"
          disabled={loading || !name.trim()}
          onClick={onSubmit}
        >
          {loading ? 'Сохраняем...' : 'Продолжить'}
        </Button>
      </div>
    </>
  )
}
