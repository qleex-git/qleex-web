'use client'

import type { UseFormReturn } from 'react-hook-form'
import { ChevronLeft } from 'lucide-react'
import { ResendCodeButton } from './ResendCodeButton'
import { FormError, fieldErrorProps } from '@/components/ui/form-error'

type OtpForm = { code: string }

interface AuthTelegramOtpStepProps {
  otpForm: UseFormReturn<OtpForm>
  loading: boolean
  onSubmit: (data: OtpForm) => void
  onBack: () => void
  onResend: () => Promise<void>
}

export function AuthTelegramOtpStep({ otpForm, loading, onSubmit, onBack, onResend }: AuthTelegramOtpStepProps) {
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
        <div className="flex items-center gap-2">
          <p className="font-display text-xl font-semibold text-foreground">Код из Telegram</p>
          {/* Subtle TG icon */}
          <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" xmlns="http://www.w3.org/2000/svg">
            <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.96 6.504-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.479.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" fill="#2AABEE"/>
          </svg>
        </div>
      </div>

      <div className="space-y-5">
        <p className="text-sm text-text-secondary">
          Мы отправили 6-значный код в Telegram-бот. Откройте чат и скопируйте код.
        </p>

        <form onSubmit={otpForm.handleSubmit(onSubmit)} className="space-y-5">
          <input
            placeholder="• • • • • •"
            maxLength={6}
            inputMode="numeric"
            autoComplete="one-time-code"
            aria-label="Код подтверждения"
            autoFocus // eslint-disable-line jsx-a11y/no-autofocus
            className="h-16 w-full rounded-2xl border border-border-interactive bg-surface-base text-center font-mono text-3xl font-semibold tracking-[0.5em] text-foreground outline-none transition-all placeholder:text-border-interactive placeholder:tracking-[0.35em] focus:border-border-focus focus:shadow-[0_0_0_3px_rgba(var(--raw-violet-rgb),0.08)]"
            {...fieldErrorProps(!!otpForm.formState.errors.code, 'auth-telegram-otp-error')}
            {...otpForm.register('code')}
          />

          <FormError id="auth-telegram-otp-error" className="justify-center text-center text-xs">
            {otpForm.formState.errors.code?.message}
          </FormError>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-primary py-3.5 text-base font-bold text-white transition-transform duration-200 hover:bg-primary/90 hover:scale-[1.02] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? 'Проверяем...' : 'Подтвердить'}
          </button>

          <ResendCodeButton onResend={onResend} label="Отправить код повторно" />
        </form>
      </div>
    </>
  )
}
