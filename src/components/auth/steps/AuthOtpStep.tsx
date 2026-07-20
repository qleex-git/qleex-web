'use client'

import type { UseFormReturn } from 'react-hook-form'
import { ChevronLeft } from 'lucide-react'
import { ResendCodeButton } from './ResendCodeButton'
import { FormError, fieldErrorProps } from '@/components/ui/form-error'

type OtpForm = { code: string }

interface AuthOtpStepProps {
  identifier: string
  otpForm: UseFormReturn<OtpForm>
  loading: boolean
  onSubmit: (data: OtpForm) => void
  onBack: () => void
  onResend: () => Promise<void>
}

export function AuthOtpStep({ identifier, otpForm, loading, onSubmit, onBack, onResend }: AuthOtpStepProps) {
  return (
    <>
      {/* Navigation + Title */}
      <div className="flex items-center gap-3">
        <button
          onClick={onBack}
          aria-label="Назад"
          className="flex h-11 w-11 items-center justify-center rounded-full text-text-secondary transition-colors hover:bg-surface-tinted"
        >
          <ChevronLeft size={18} />
        </button>
        <p className="font-display text-xl font-semibold text-foreground">Введите код</p>
      </div>

      <div className="space-y-5">
        <p className="text-sm text-text-secondary">
          Мы отправили 6-значный код на{' '}
          <span className="font-medium text-foreground">{identifier}</span>
        </p>

        <form onSubmit={otpForm.handleSubmit(onSubmit)} className="space-y-5">
          {/* OTP Input — vault-code aesthetic */}
          <div className="relative">
            <input
              data-testid="auth-otp-input"
              placeholder="• • • • • •"
              maxLength={6}
              inputMode="numeric"
              autoComplete="one-time-code"
              aria-label="Код подтверждения"
              autoFocus // eslint-disable-line jsx-a11y/no-autofocus
              className="peer h-16 w-full rounded-2xl border border-border-interactive bg-surface-base text-center font-mono text-3xl font-semibold tracking-[0.5em] text-foreground outline-none transition-all placeholder:text-border-interactive placeholder:tracking-[0.35em] focus:border-border-focus focus:shadow-[0_0_0_3px_rgba(var(--raw-violet-rgb),0.08)]"
              {...fieldErrorProps(!!otpForm.formState.errors.code, 'auth-otp-error')}
              {...otpForm.register('code')}
            />
            {/* Subtle gold accent underline on focus — via CSS sibling */}
            <div
              className="pointer-events-none absolute bottom-0 left-1/2 h-[2px] w-0 -translate-x-1/2 rounded-full transition-all duration-500 peer-focus:w-2/3"
              style={{ background: 'var(--gradient-brand)' }}
            />
          </div>

          <FormError id="auth-otp-error" className="justify-center text-center text-xs">
            {otpForm.formState.errors.code?.message}
          </FormError>

          <button
            data-testid="auth-submit-btn"
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-primary py-3.5 text-base font-bold text-white transition-transform duration-200 hover:bg-primary/90 hover:scale-[1.02] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? 'Проверяем...' : 'Подтвердить'}
          </button>

          <ResendCodeButton onResend={onResend} />
        </form>
      </div>
    </>
  )
}
