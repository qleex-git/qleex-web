'use client'

import type { UseFormReturn } from 'react-hook-form'
import { ChevronLeft } from 'lucide-react'
import { ResendCodeButton } from './ResendCodeButton'
import { TelegramGlyph } from './TelegramGlyph'
import { FormError, fieldErrorProps } from '@/components/ui/form-error'

type OtpForm = { code: string }

/**
 * Which OTP channel this step is verifying.
 *
 * The backend has always been ONE code path — `OtpCodeService.generate` /
 * `verify` over a single `(identifier, OtpType)` contract. The only structural
 * asymmetry is what the identifier IS: for phone/email it is the address the
 * code was sent to, which the user should see so they can spot a typo; for
 * Telegram it is an opaque `sessionToken`, a secret that must never be
 * rendered. Modelling that as a discriminated union rather than an
 * `identifier?: string` makes the asymmetry unrepresentable-if-wrong: there is
 * no telegram identifier to accidentally paint.
 */
export type OtpChannel =
  | { kind: 'email'; identifier: string }
  | { kind: 'phone'; identifier: string }
  | { kind: 'telegram' }

interface AuthOtpStepProps {
  channel: OtpChannel
  otpForm: UseFormReturn<OtpForm>
  loading: boolean
  onSubmit: (data: OtpForm) => void
  onBack: () => void
  onResend: () => Promise<void>
}

/**
 * Per-channel presentation. Everything else — the vault-code input, the
 * one-time-code autofill hint, the error slot, the submit button and the
 * resend affordance — is identical by construction, which is the whole point
 * of the consolidation (this used to be two near-duplicate components that
 * drifted: only one of them had testids, only one had the focus underline).
 *
 * The testids differ per channel on purpose and are load-bearing for existing
 * suites: `auth-otp-*` was asserted for phone/email, and the Telegram step's
 * error slot has always been `auth-telegram-otp-error`.
 */
const CHANNEL_UI = {
  email: {
    title: 'Введите код',
    inputTestId: 'auth-otp-input',
    submitTestId: 'auth-submit-btn',
    errorId: 'auth-otp-error',
    resendLabel: undefined,
  },
  phone: {
    title: 'Введите код',
    inputTestId: 'auth-otp-input',
    submitTestId: 'auth-submit-btn',
    errorId: 'auth-otp-error',
    resendLabel: undefined,
  },
  telegram: {
    title: 'Код из Telegram',
    inputTestId: 'auth-telegram-otp-input',
    submitTestId: 'auth-telegram-submit-btn',
    errorId: 'auth-telegram-otp-error',
    resendLabel: 'Отправить код повторно',
  },
} as const

export function AuthOtpStep({ channel, otpForm, loading, onSubmit, onBack, onResend }: AuthOtpStepProps) {
  const ui = CHANNEL_UI[channel.kind]

  return (
    <>
      {/* Navigation + Title */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Назад"
          className="flex h-11 w-11 items-center justify-center rounded-full text-text-secondary transition-colors hover:bg-surface-tinted"
        >
          <ChevronLeft size={18} />
        </button>
        <div className="flex items-center gap-2">
          <p className="font-display text-xl font-semibold text-foreground">{ui.title}</p>
          {channel.kind === 'telegram' && (
            <TelegramGlyph className="h-5 w-5 shrink-0 text-primary" />
          )}
        </div>
      </div>

      <div className="space-y-5">
        <p className="text-sm text-text-secondary">
          {channel.kind === 'telegram' ? (
            'Мы отправили 6-значный код в Telegram-бот. Откройте чат и скопируйте код.'
          ) : (
            <>
              Мы отправили 6-значный код на{' '}
              <span className="font-medium text-foreground">{channel.identifier}</span>
            </>
          )}
        </p>

        <form onSubmit={otpForm.handleSubmit(onSubmit)} className="space-y-5">
          {/* OTP Input — vault-code aesthetic */}
          <div className="relative">
            <input
              data-testid={ui.inputTestId}
              placeholder="• • • • • •"
              maxLength={6}
              inputMode="numeric"
              autoComplete="one-time-code"
              aria-label="Код подтверждения"
              autoFocus // eslint-disable-line jsx-a11y/no-autofocus
              className="peer h-16 w-full rounded-2xl border border-border-interactive bg-surface-base text-center font-mono text-3xl font-semibold tracking-[0.5em] text-foreground outline-none transition-all placeholder:text-border-interactive placeholder:tracking-[0.35em] focus:border-border-focus focus:shadow-[var(--shadow-brand-ring)]"
              {...fieldErrorProps(!!otpForm.formState.errors.code, ui.errorId)}
              {...otpForm.register('code')}
            />
            {/* Subtle gold accent underline on focus — via CSS sibling */}
            <div
              className="pointer-events-none absolute bottom-0 left-1/2 h-[2px] w-0 -translate-x-1/2 rounded-full transition-all duration-500 peer-focus:w-2/3"
              style={{ background: 'var(--gradient-brand)' }}
            />
          </div>

          <FormError id={ui.errorId} className="justify-center text-center text-xs">
            {otpForm.formState.errors.code?.message}
          </FormError>

          <button
            data-testid={ui.submitTestId}
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-primary py-3.5 text-base font-bold text-white transition-transform duration-200 hover:bg-primary/90 hover:scale-[1.02] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? 'Проверяем...' : 'Подтвердить'}
          </button>

          <ResendCodeButton onResend={onResend} label={ui.resendLabel} />
        </form>
      </div>
    </>
  )
}
