'use client'

import { useState, useRef, useEffect } from 'react'
import type { UseFormReturn } from 'react-hook-form'
import dynamic from 'next/dynamic'
import { Button } from '@/components/ui/button'
import { TurnstileWidget } from '@/components/auth/TurnstileWidget'
import { TurnstileActions } from '@/lib/turnstile-actions'
import { CrossDomainLink } from '@/components/shared/CrossDomainLink'
import {
  LegalAcceptanceCheckboxes,
  type LegalAcceptanceState,
} from '@/components/auth/LegalAcceptanceCheckboxes'
import { ChevronLeft } from 'lucide-react'
import { cn } from '@/lib/utils'
import { isPhoneAuthEnabled } from '@/lib/features'
import { getAuthSubtitle } from '../utils'
import type { HostContext } from '@/lib/routes'

// PhoneInput is lazy-loaded so the country-picker + libphonenumber payload do
// not enter the /auth bundle when phone-auth is off. With flag off the branch
// below never renders, so the dynamic import is never resolved.
const PhoneInput = dynamic(
  () => import('@/components/auth/PhoneInput').then((m) => ({ default: m.PhoneInput })),
  { ssr: false, loading: () => null },
)

type Mode = 'phone' | 'email'
type EmailForm = { email: string }

interface IdentifierViewModel {
  mode: Mode
  ctx: HostContext
  loading: boolean
  canSubmitOtp: boolean
  phone: string | null
  phoneReady: boolean
  emailForm: UseFormReturn<EmailForm>
  legalAcceptance: LegalAcceptanceState
}

interface TelegramCapability {
  available: boolean
  loading: boolean
}

interface TurnstileCapability {
  token: string | null
  onSuccess: (token: string) => void
  onExpire: () => void
}

interface AuthIdentifierStepProps {
  viewModel: IdentifierViewModel
  telegram: TelegramCapability
  turnstile: TurnstileCapability
  onModeSwitch: (m: Mode) => void
  onSubmitPhone: () => void
  onSubmitEmail: (data: EmailForm) => void
  onStartTelegram: () => void
  onPhoneChange: (phone: string | null) => void
  onPhoneReady: (ready: boolean) => void
  onLegalAcceptanceChange: (next: LegalAcceptanceState) => void
  onBack: () => void
}

export function AuthIdentifierStep({
  viewModel: vm,
  telegram,
  turnstile,
  onModeSwitch,
  onSubmitPhone,
  onSubmitEmail,
  onStartTelegram,
  onPhoneChange,
  onPhoneReady,
  onLegalAcceptanceChange,
  onBack,
}: AuthIdentifierStepProps) {
  const { mode, ctx, loading, canSubmitOtp, phoneReady, emailForm, legalAcceptance } = vm
  const emailValue = emailForm.watch('email') ?? ''
  const phoneAuthOn = isPhoneAuthEnabled()

  // Shake animation on email validation error (presentation-only)
  const [emailErrorKey, setEmailErrorKey] = useState(0)
  const emailErrorRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!emailErrorRef.current) return
    emailErrorRef.current.animate(
      [
        { transform: 'translateX(0)' },
        { transform: 'translateX(-6px)' },
        { transform: 'translateX(6px)' },
        { transform: 'translateX(-4px)' },
        { transform: 'translateX(4px)' },
        { transform: 'translateX(0)' },
      ],
      { duration: 350, easing: 'ease-in-out' },
    )
  }, [emailErrorKey])

  return (
    <>
      {/* Header */}
      <div className="space-y-1">
        <div className="flex items-center">
          <button
            onClick={onBack}
            aria-label="Назад"
            className="flex size-11 shrink-0 items-center justify-center rounded-full text-text-muted transition-colors hover:bg-surface-tinted hover:text-foreground"
          >
            <ChevronLeft size={20} />
          </button>
          <p className="flex flex-1 items-center justify-center gap-2 text-2xl font-bold tracking-tight">
            <span className="text-primary">Qleex</span>
            <span className={cn(
              "inline-flex items-center rounded-lg px-2 py-0.5 text-lg font-bold leading-tight text-white",
              ctx === 'master' ? 'bg-orange-500' : 'bg-primary',
            )}>
              {ctx === 'master' ? 'PRO' : 'ID'}
            </span>
          </p>
          <div className="w-11 shrink-0" />
        </div>
        <p className="text-center text-sm text-text-muted">{getAuthSubtitle(ctx)}</p>
        {ctx === 'master' && (
          <div className="mt-3 space-y-1.5 text-left">
            {['Записи и расписание', 'Напоминания клиентам', 'Профиль и портфолио'].map((text) => (
              <p key={text} className="flex items-center gap-2 text-xs text-text-muted">
                <span className="h-1 w-1 rounded-full bg-orange-500 shrink-0" />
                {text}
              </p>
            ))}
          </div>
        )}
      </div>

      {/* Content */}
      <div className="space-y-4">
        {/* Mode tabs — only when phone-auth is on; with phone hidden, email is
            the single visible mode and the tab container is dropped for a
            cleaner UX. See `isPhoneAuthEnabled` + Phase B feature flag plan. */}
        {phoneAuthOn && (
          <div className="flex rounded-2xl bg-surface-tinted p-1 gap-1">
            {(['phone', 'email'] as Mode[]).map((m) => (
              <button
                key={m}
                onClick={() => onModeSwitch(m)}
                data-testid={m === 'phone' ? 'auth-mode-phone' : 'auth-mode-email'}
                className={cn(
                  'flex-1 rounded-xl py-2 text-sm font-medium transition-all',
                  mode === m
                    ? 'bg-surface-base text-foreground shadow-sm'
                    : 'text-text-muted hover:text-foreground',
                )}
              >
                {m === 'phone' ? 'Телефон' : 'Email'}
              </button>
            ))}
          </div>
        )}

        {/* Phone — gated by both flag and current mode for defense in depth */}
        {phoneAuthOn && mode === 'phone' && (
          <PhoneInput
            onChange={onPhoneChange}
            onReady={onPhoneReady}
            onSubmit={onSubmitPhone}
            disabled={loading}
            autoFocus // eslint-disable-line jsx-a11y/no-autofocus
          />
        )}

        {/* Email — also rendered when phone-auth is off (default mode coerced
            to 'email' upstream by useAuthFlow). */}
        {(mode === 'email' || !phoneAuthOn) && (
          <form id="email-form" noValidate onSubmit={emailForm.handleSubmit(onSubmitEmail, () => setEmailErrorKey((k) => k + 1))}>
            <input
              type="email"
              inputMode="email"
              placeholder="you@example.com"
              autoFocus // eslint-disable-line jsx-a11y/no-autofocus
              data-testid="auth-email-input"
              aria-label="Электронная почта"
              className={cn(
                'h-14 w-full rounded-2xl bg-surface-tinted border-2 outline-none transition-all text-xl font-medium px-4 placeholder:text-xl placeholder:font-medium placeholder:text-text-muted',
                emailForm.formState.errors.email
                  ? 'border-state-error focus:border-state-error'
                  : 'border-transparent focus:border-primary hover:border-border',
              )}
              {...emailForm.register('email')}
            />
            {emailForm.formState.errors.email && (
              <div
                ref={emailErrorRef}
                className="mt-2 text-state-error text-sm leading-snug"
              >
                {emailForm.formState.errors.email.message} — проверьте формат,
                например <span className="font-medium">name@example.com</span>
              </div>
            )}
          </form>
        )}

        {/* Social providers */}
        <div className="flex items-center gap-2">
          <div className="flex-1 border-t" />
          <span className="text-xs text-text-muted px-2">или</span>
          <div className="flex-1 border-t" />
        </div>
        <div className="flex justify-center gap-3">
          {telegram.available && (
            <button
              onClick={onStartTelegram}
              disabled={telegram.loading || loading}
              data-testid="auth-mode-telegram"
              title="Telegram"
              aria-label="Войти через Telegram"
              className={cn(
                'flex h-12 w-12 items-center justify-center rounded-2xl border bg-surface-tinted transition-colors hover:bg-surface-tinted',
                telegram.loading && 'animate-pulse',
              )}
            >
              <svg viewBox="0 0 24 24" className="h-6 w-6" xmlns="http://www.w3.org/2000/svg">
                <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.96 6.504-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.479.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" fill="#2AABEE"/>
              </svg>
            </button>
          )}
          <button
            disabled
            title="Google — скоро"
            aria-label="Войти через Google (скоро)"
            className="flex h-12 w-12 items-center justify-center rounded-2xl border bg-surface-tinted opacity-50 cursor-not-allowed"
          >
            <svg viewBox="0 0 24 24" className="h-6 w-6" xmlns="http://www.w3.org/2000/svg">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/>
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
            </svg>
          </button>
          <button
            disabled
            title="Apple — скоро"
            aria-label="Войти через Apple (скоро)"
            className="flex h-12 w-12 items-center justify-center rounded-2xl border bg-surface-tinted opacity-50 cursor-not-allowed"
          >
            <svg viewBox="0 0 16 16" className="h-6 w-6 fill-foreground" xmlns="http://www.w3.org/2000/svg">
              <path d="M11.182.008C11.148-.03 9.923.023 8.857 1.18c-1.066 1.156-.902 2.482-.878 2.516s1.52.087 2.475-1.258.762-2.391.728-2.43m3.314 11.733c-.048-.096-2.325-1.234-2.113-3.422s1.675-2.789 1.698-2.854-.597-.79-1.254-1.157a3.7 3.7 0 0 0-1.563-.434c-.108-.003-.483-.095-1.254.116-.508.139-1.653.589-1.968.607-.316.018-1.256-.522-2.267-.665-.647-.125-1.333.131-1.824.328-.49.196-1.422.754-2.074 2.237-.652 1.482-.311 3.83-.067 4.56s.625 1.924 1.273 2.796c.576.984 1.34 1.667 1.659 1.899s1.219.386 1.843.067c.502-.308 1.408-.485 1.766-.472.357.013 1.061.154 1.782.539.571.197 1.111.115 1.652-.105.541-.221 1.324-1.059 2.238-2.758q.52-1.185.473-1.282"/>
            </svg>
          </button>
        </div>

        <TurnstileWidget
          /* Force unmount/remount when action changes (mode toggle phone↔email).
             A token minted for phone_otp_request cannot be used to satisfy
             email_otp_request — re-init is the correct UX even though the
             user momentarily sees the widget refresh.
             When phone-auth is off, the action is unconditionally email so the
             widget never mounts in the phone variant. */
          key={phoneAuthOn && mode === 'phone' ? TurnstileActions.PHONE_OTP_REQUEST : TurnstileActions.EMAIL_OTP_REQUEST}
          onSuccess={turnstile.onSuccess}
          onExpire={turnstile.onExpire}
          action={phoneAuthOn && mode === 'phone' ? TurnstileActions.PHONE_OTP_REQUEST : TurnstileActions.EMAIL_OTP_REQUEST}
        />

        {/* Legal acceptance — required for first-time creation. Backend
            re-validates the same set on verify, so frontend bypass via
            devtools cannot register a user (Guardrail 1+3). */}
        <LegalAcceptanceCheckboxes
          value={legalAcceptance}
          onChange={onLegalAcceptanceChange}
        />

        {/* Submit — when phone-auth is off the button always submits the email
            form. The branches collapse to a single email submit path. */}
        <Button
          data-testid="auth-send-code-btn"
          className="w-full rounded-2xl h-12 text-base font-semibold"
          disabled={
            loading || !canSubmitOtp || !legalAcceptance.ready ||
            (phoneAuthOn && mode === 'phone' && !phoneReady) ||
            ((!phoneAuthOn || mode === 'email') && !emailValue.trim())
          }
          onClick={phoneAuthOn && mode === 'phone' ? onSubmitPhone : undefined}
          type={phoneAuthOn && mode === 'phone' ? 'button' : 'submit'}
          form={phoneAuthOn && mode === 'phone' ? undefined : 'email-form'}
        >
          {loading ? 'Отправляем...' : ctx === 'master' ? 'Войти в кабинет' : 'Далее'}
        </Button>
      </div>

      {/* Footer toggle */}
      {(ctx === 'client' || ctx === 'dev') && (
        <p className="mt-4 text-center text-sm text-text-muted">
          Вы мастер?{' '}
          <CrossDomainLink targetCtx="master" path="/auth" className="text-primary font-medium hover:underline">
            Войти как мастер
          </CrossDomainLink>
        </p>
      )}
      {ctx === 'master' && (
        <p className="mt-4 text-center text-sm text-text-muted">
          Вы клиент?{' '}
          <CrossDomainLink targetCtx="client" path="/auth" className="text-primary font-medium hover:underline">
            Запись к мастеру
          </CrossDomainLink>
        </p>
      )}
    </>
  )
}
