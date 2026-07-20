'use client'

import type { UseFormReturn } from 'react-hook-form'
import { ChevronLeft } from 'lucide-react'
import { CaptchaWidget } from '@/components/auth/CaptchaWidget'
import { TurnstileActions } from '@/lib/turnstile-actions'
import { cn } from '@/lib/utils'
import { FormError, fieldErrorProps } from '@/components/ui/form-error'

type EmailForm = { email: string }

interface AuthMagicLinkStepProps {
  emailForm: UseFormReturn<EmailForm>
  loading: boolean
  /** Turnstile gate — false until a token is present (when Turnstile is enabled). */
  canSubmit: boolean
  turnstile: {
    token: string | null
    onSuccess: (token: string) => void
    onExpire: () => void
    /** Invisible-captcha (Yandex) bridge — registers execute() for submit-time verification. */
    registerExecute?: (fn: (() => Promise<string>) | null) => void
  }
  onSubmit: (data: EmailForm) => void
  onBack: () => void
}

/**
 * Dedicated magic-link request step. Has its OWN Turnstile widget bound to
 * MAGIC_LINK_REQUEST — the identifier step's widget mints an EMAIL_OTP_REQUEST
 * token which the backend's action-bound magic-link endpoint would reject.
 */
export function AuthMagicLinkStep({
  emailForm,
  loading,
  canSubmit,
  turnstile,
  onSubmit,
  onBack,
}: AuthMagicLinkStepProps) {
  const emailValue = emailForm.watch('email') ?? ''
  return (
    <>
      <div className="flex items-center gap-3">
        <button
          onClick={onBack}
          aria-label="Назад"
          className="flex h-10 w-10 items-center justify-center rounded-full text-text-secondary transition-colors hover:bg-surface-tinted"
        >
          <ChevronLeft size={18} />
        </button>
        <p className="font-display text-xl font-semibold text-foreground">Вход по ссылке</p>
      </div>

      <div className="space-y-4">
        <p className="text-sm text-text-secondary">
          Укажите email — мы пришлём ссылку для входа в один клик. Код не нужен.
        </p>

        <form id="magic-link-form" noValidate onSubmit={emailForm.handleSubmit(onSubmit)}>
          <input
            type="email"
            inputMode="email"
            placeholder="you@example.com"
            autoFocus // eslint-disable-line jsx-a11y/no-autofocus
            data-testid="auth-magic-email-input"
            aria-label="Электронная почта"
            className={cn(
              'h-14 w-full rounded-2xl border bg-surface-base px-4 text-lg font-medium outline-none transition-all placeholder:text-text-placeholder',
              emailForm.formState.errors.email
                ? 'border-state-error focus:border-state-error'
                : 'border-border-interactive focus:border-border-focus focus:shadow-[0_0_0_3px_rgba(var(--raw-violet-rgb),0.08)]',
            )}
            {...fieldErrorProps(!!emailForm.formState.errors.email, 'auth-magic-email-error')}
            {...emailForm.register('email')}
          />
          <FormError id="auth-magic-email-error" className="mt-2 leading-snug">
            {emailForm.formState.errors.email?.message}
          </FormError>
        </form>

        <CaptchaWidget
          onSuccess={turnstile.onSuccess}
          onExpire={turnstile.onExpire}
          registerExecute={turnstile.registerExecute}
          action={TurnstileActions.MAGIC_LINK_REQUEST}
        />

        <button
          data-testid="auth-magic-send-btn"
          type="submit"
          form="magic-link-form"
          disabled={loading || !canSubmit || !emailValue.trim()}
          className="w-full rounded-full bg-primary py-3.5 text-base font-bold text-white transition-transform duration-200 hover:bg-primary/90 hover:scale-[1.02] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? 'Отправляем...' : 'Прислать ссылку'}
        </button>
      </div>
    </>
  )
}
