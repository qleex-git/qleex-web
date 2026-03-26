'use client'

import type { UseFormReturn } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ChevronLeft } from 'lucide-react'

type OtpForm = { code: string }

interface AuthOtpStepProps {
  identifier: string
  otpForm: UseFormReturn<OtpForm>
  loading: boolean
  onSubmit: (data: OtpForm) => void
  onBack: () => void
}

export function AuthOtpStep({ identifier, otpForm, loading, onSubmit, onBack }: AuthOtpStepProps) {
  return (
    <>
      <div className="flex items-center gap-3">
        <button
          onClick={onBack}
          aria-label="Назад"
          className="flex size-11 items-center justify-center rounded-xl hover:bg-muted transition-colors duration-[--duration-micro] text-muted-foreground"
        >
          <ChevronLeft size={18} />
        </button>
        <p className="font-semibold">Введите код</p>
      </div>

      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Мы отправили 6-значный код для{' '}
          <span className="font-medium text-foreground">{identifier}</span>
        </p>
        <form onSubmit={otpForm.handleSubmit(onSubmit)} className="space-y-3">
          <Input
            data-testid="auth-otp-input"
            placeholder="000000"
            maxLength={6}
            inputMode="numeric"
            autoComplete="one-time-code"
            aria-label="Код подтверждения"
            className="h-13 rounded-2xl text-center text-2xl tracking-[0.5em] font-mono bg-muted/40 border-0 focus-visible:ring-[3px] focus-visible:ring-ring/50"
            autoFocus
            {...otpForm.register('code')}
          />
          {otpForm.formState.errors.code && (
            <p className="text-destructive text-xs text-center">
              {otpForm.formState.errors.code.message}
            </p>
          )}
          <Button
            data-testid="auth-submit-btn"
            type="submit"
            className="w-full rounded-2xl h-12 text-base font-semibold"
            disabled={loading}
          >
            {loading ? 'Проверяем...' : 'Войти'}
          </Button>
        </form>
      </div>
    </>
  )
}
