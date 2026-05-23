'use client'

import { useState, useRef, useEffect } from 'react'
import type { UseFormReturn } from 'react-hook-form'
import dynamic from 'next/dynamic'
import { TurnstileWidget } from '@/components/auth/TurnstileWidget'
import { TurnstileActions } from '@/lib/turnstile-actions'
import { CrossDomainLink } from '@/components/shared/CrossDomainLink'
import { GradientText } from '@/components/shared/GradientText'
import {
  LegalAcceptanceCheckboxes,
  type LegalAcceptanceState,
} from '@/components/auth/LegalAcceptanceCheckboxes'
import { ChevronLeft } from 'lucide-react'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import { isPhoneAuthEnabled, isSplitConsentEnabled } from '@/lib/features'
import type { HostContext } from '@/lib/routes'

// Lazy PhoneInput — see main AuthIdentifierStep for rationale.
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
  // Split-consent flag (plan AD-12): when ON, hide the 5 legal checkboxes from
  // the identifier screen — they move to a dedicated post-OTP step that only
  // renders for new users. A micro-copy under the submit button preserves the
  // implicit-by-clicking-Далее notice required for 152-ФЗ ст.6 ч.1 п.5 basis.
  const splitConsentOn = isSplitConsentEnabled()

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
      {/* ── Header ── */}
      <div className="space-y-2 text-center">
        <div className="flex items-center">
          <button
            onClick={onBack}
            aria-label="Закрыть"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-text-secondary transition-colors hover:bg-surface-tinted hover:text-foreground"
          >
            <ChevronLeft size={20} />
          </button>
          <div className="flex-1">
            <GradientText as="p" className="text-4xl font-semibold">Qleex</GradientText>
          </div>
          <div className="w-10 shrink-0" />
        </div>
        <p className="text-sm text-text-secondary">
          {ctx === 'master' ? 'Вход для мастеров' : 'Войти или создать профиль'}
        </p>
        {ctx === 'master' && (
          <div className="mt-3 space-y-1.5 text-left">
            {['Записи и расписание', 'Напоминания клиентам', 'Профиль и портфолио'].map((text) => (
              <p key={text} className="flex items-center gap-2 text-xs text-text-muted">
                <span className="h-1 w-1 shrink-0 rounded-full bg-accent" />
                {text}
              </p>
            ))}
          </div>
        )}
      </div>

      {/* ── Content ── */}
      <div className="space-y-4">
        {/* Mode tabs — only when phone-auth is on. See main variant for rationale. */}
        {phoneAuthOn && (
          <div className="flex gap-1 rounded-full bg-surface-tinted p-1">
            {(['phone', 'email'] as Mode[]).map((m) => (
              <button
                key={m}
                onClick={() => onModeSwitch(m)}
                data-testid={m === 'phone' ? 'auth-mode-phone' : 'auth-mode-email'}
                className={cn(
                  'flex-1 rounded-full py-2.5 text-sm font-medium transition-all',
                  mode === m
                    ? 'bg-primary text-white shadow-sm'
                    : 'text-text-secondary hover:text-foreground',
                )}
              >
                {m === 'phone' ? 'Телефон' : 'Email'}
              </button>
            ))}
          </div>
        )}

        {/* Phone input — gated by flag + mode */}
        {phoneAuthOn && mode === 'phone' && (
          <PhoneInput
            onChange={onPhoneChange}
            onReady={onPhoneReady}
            onSubmit={onSubmitPhone}
            disabled={loading}
            autoFocus // eslint-disable-line jsx-a11y/no-autofocus
          />
        )}

        {/* Email input — also shown when phone-auth is off (default mode coerces to email) */}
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
                'h-14 w-full rounded-2xl border bg-surface-base px-4 text-lg font-medium outline-none transition-all placeholder:text-text-placeholder',
                emailForm.formState.errors.email
                  ? 'border-state-error focus:border-state-error'
                  : 'border-border-interactive focus:border-border-focus focus:shadow-[0_0_0_3px_rgba(var(--raw-violet-rgb),0.08)]',
              )}
              {...emailForm.register('email')}
            />
            {emailForm.formState.errors.email && (
              <div
                ref={emailErrorRef}
                className="mt-2 text-sm leading-snug text-state-error"
              >
                {emailForm.formState.errors.email.message} — проверьте формат,
                например <span className="font-medium">name@example.com</span>
              </div>
            )}
          </form>
        )}

        {/* Divider */}
        <div className="flex items-center gap-3">
          <div className="flex-1 border-t border-border-rest" />
          <span className="text-xs text-text-muted">или</span>
          <div className="flex-1 border-t border-border-rest" />
        </div>

        {/* Social providers */}
        <div className="flex justify-center gap-3">
          {telegram.available && (
            <button
              onClick={onStartTelegram}
              disabled={telegram.loading || loading}
              data-testid="auth-mode-telegram"
              title="Telegram"
              aria-label="Войти через Telegram"
              className={cn(
                'flex h-12 w-12 items-center justify-center rounded-full border border-border-interactive transition-colors hover:border-border-focus hover:bg-surface-tinted',
                telegram.loading && 'animate-pulse',
              )}
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" xmlns="http://www.w3.org/2000/svg">
                <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.96 6.504-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.479.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" fill="#2AABEE"/>
              </svg>
            </button>
          )}
          {/* TODO: вернуть Google и Apple авторизацию когда будут готовы */}
        </div>

        <TurnstileWidget
          /* When phone-auth is off the action is unconditionally email. */
          key={phoneAuthOn && mode === 'phone' ? TurnstileActions.PHONE_OTP_REQUEST : TurnstileActions.EMAIL_OTP_REQUEST}
          onSuccess={turnstile.onSuccess}
          onExpire={turnstile.onExpire}
          action={phoneAuthOn && mode === 'phone' ? TurnstileActions.PHONE_OTP_REQUEST : TurnstileActions.EMAIL_OTP_REQUEST}
        />

        {/* Legal acceptance — required for first-time creation on the LEGACY
            path (when split-consent flag is OFF). The backend gate runs
            unconditionally on user-creation, so even if a returning user
            reaches this UI the data is collected & ignored.
            Submit button stays disabled until all four mandatory boxes are
            ticked (Guardrail 3 frontend half). */}
        {!splitConsentOn && (
          <LegalAcceptanceCheckboxes
            value={legalAcceptance}
            onChange={onLegalAcceptanceChange}
          />
        )}

        {/* Submit — when phone-auth is off it always submits the email form. */}
        <button
          data-testid="auth-send-code-btn"
          className="w-full rounded-full bg-primary py-3.5 text-base font-bold text-white transition-transform duration-200 hover:bg-primary/90 hover:scale-[1.02] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
          disabled={
            loading || !canSubmitOtp || (!splitConsentOn && !legalAcceptance.ready) ||
            (phoneAuthOn && mode === 'phone' && !phoneReady) ||
            ((!phoneAuthOn || mode === 'email') && !emailValue.trim())
          }
          onClick={phoneAuthOn && mode === 'phone' ? onSubmitPhone : undefined}
          type={phoneAuthOn && mode === 'phone' ? 'button' : 'submit'}
          form={phoneAuthOn && mode === 'phone' ? undefined : 'email-form'}
        >
          {loading ? 'Отправляем...' : ctx === 'master' ? 'Войти в кабинет' : 'Получить код'}
        </button>

        {/* Micro-copy under submit — appears only on the new (split-consent)
            flow as the implicit notice for 152-ФЗ ст.6 ч.1 п.5 legal basis.
            Full ст.9 affirmative-action consent is collected on the dedicated
            consent step after OTP verify (new users only). */}
        {splitConsentOn && (
          <p className="mt-2 text-center text-xs text-text-muted">
            Нажимая «{ctx === 'master' ? 'Войти в кабинет' : 'Получить код'}», вы соглашаетесь с{' '}
            <Link href="/terms" target="_blank" className="text-primary hover:underline">
              Условиями использования
            </Link>{' '}и{' '}
            <Link href="/privacy" target="_blank" className="text-primary hover:underline">
              Политикой конфиденциальности
            </Link>
            .
          </p>
        )}
      </div>

      {/* Footer — switch context */}
      {(ctx === 'client' || ctx === 'dev') && (
        <p className="mt-4 text-center text-sm text-text-muted">
          Вы мастер?{' '}
          <CrossDomainLink targetCtx="master" path="/auth" className="font-medium text-primary hover:underline">
            Войти как мастер
          </CrossDomainLink>
        </p>
      )}
      {ctx === 'master' && (
        <p className="mt-4 text-center text-sm text-text-muted">
          Вы клиент?{' '}
          <CrossDomainLink targetCtx="client" path="/auth" className="font-medium text-primary hover:underline">
            Запись к мастеру
          </CrossDomainLink>
        </p>
      )}
    </>
  )
}
