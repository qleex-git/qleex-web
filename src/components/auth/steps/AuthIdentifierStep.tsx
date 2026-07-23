'use client'

import { useState, useRef, useEffect } from 'react'
import type { UseFormReturn } from 'react-hook-form'
import dynamic from 'next/dynamic'
import { CaptchaWidget } from '@/components/auth/CaptchaWidget'
import { TurnstileActions } from '@/lib/turnstile-actions'
import { CrossDomainLink } from '@/components/shared/CrossDomainLink'
import { GradientText } from '@/components/shared/GradientText'
import { TelegramGlyph } from './TelegramGlyph'
// LegalAcceptanceCheckboxes intentionally NOT imported — checkboxes moved
// to AuthConsentStep (new users only, after OTP verify).
import { ChevronLeft } from 'lucide-react'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import { isPhoneAuthEnabled, isMagicLinkEnabled } from '@/lib/features'
import { IDENTIFIER_DISCLOSURE, LEGAL_URLS } from '@/lib/legalCopy'
import type { HostContext } from '@/lib/routes'
import { FormError, fieldErrorProps } from '@/components/ui/form-error'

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
}

interface TelegramCapability {
  available: boolean
  loading: boolean
}

interface TurnstileCapability {
  token: string | null
  onSuccess: (token: string) => void
  onExpire: () => void
  /** Invisible-captcha (Yandex) bridge — registers execute() for submit-time verification. */
  registerExecute?: (fn: (() => Promise<string>) | null) => void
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
  onBack: () => void
  /** Enter the dedicated magic-link request step (passwordless email link). */
  onGoMagicLink: () => void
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
  onBack,
  onGoMagicLink,
}: AuthIdentifierStepProps) {
  const { mode, ctx, loading, canSubmitOtp, phoneReady, emailForm } = vm
  const emailValue = emailForm.watch('email') ?? ''
  const phoneAuthOn = isPhoneAuthEnabled()
  // Whether ANY social/external login button is shown. Today only Telegram can
  // appear here (Google/Apple FE rows are product-hidden — see the comment by
  // the social block); when they're re-enabled, OR their availability in. When
  // false, the "или" divider + the empty social row are hidden so the divider
  // isn't left orphaned above nothing.
  const hasSocialLogin = telegram.available

  const [emailErrorKey, setEmailErrorKey] = useState(0)
  const emailErrorRef = useRef<HTMLSpanElement>(null)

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
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-text-secondary transition-colors hover:bg-surface-tinted hover:text-foreground"
          >
            <ChevronLeft size={20} />
          </button>
          <div className="flex-1">
            <GradientText as="p" className="text-4xl font-semibold">Qleex</GradientText>
          </div>
          <div className="w-11 shrink-0" />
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
        {/* ── PRIMARY: Telegram ──────────────────────────────────────────
            Telegram is the fastest path (no code to type when the user is
            already signed into the app on the same device), so it leads the
            screen instead of hiding under the divider as a 48px icon. Email
            below is the alternative, not the demoted option.

            `telegram.available` is computed by AuthSheet as
            `!isTMA && isTelegramAuthEnabled()` — inside the Telegram Mini App
            it is false, because initData auto-auth has already signed the user
            in and offering "log in with Telegram" there is nonsense. That
            guard lives at the call site; this component only honours it. */}
        {telegram.available && (
          <button
            type="button"
            onClick={onStartTelegram}
            disabled={telegram.loading || loading}
            data-testid="auth-mode-telegram"
            className={cn(
              'flex w-full items-center justify-center gap-2.5 rounded-full bg-primary py-3.5 text-base font-bold text-white transition-transform duration-200 hover:bg-primary/90 hover:scale-[1.02] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50',
              telegram.loading && 'animate-pulse',
            )}
          >
            <TelegramGlyph className="h-5 w-5 shrink-0" />
            {telegram.loading ? 'Открываем Telegram...' : 'Продолжить через Telegram'}
          </button>
        )}

        {/* Divider — separates the primary Telegram CTA from the email
            alternative below. Rendered only when a social login actually
            exists, otherwise it would hang orphaned above the email form
            (see AuthIdentifierStep.divider.test.tsx). */}
        {hasSocialLogin && (
          <div className="flex items-center gap-3">
            <div className="flex-1 border-t border-border-rest" />
            <span className="text-xs text-text-muted">или</span>
            <div className="flex-1 border-t border-border-rest" />
          </div>
        )}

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
              autoComplete="email"
              placeholder="you@example.com"
              autoFocus // eslint-disable-line jsx-a11y/no-autofocus
              data-testid="auth-email-input"
              aria-label="Электронная почта"
              className={cn(
                'h-14 w-full rounded-2xl border bg-surface-base px-4 text-xl font-medium outline-none transition-all placeholder:text-text-placeholder',
                emailForm.formState.errors.email
                  ? 'border-state-error focus:border-state-error'
                  : 'border-border-interactive focus:border-border-focus focus:shadow-[var(--shadow-brand-ring)]',
              )}
              {...fieldErrorProps(!!emailForm.formState.errors.email, 'auth-email-error')}
              {...emailForm.register('email')}
            />
            <FormError id="auth-email-error" className="mt-2 leading-snug">
              {emailForm.formState.errors.email && (
                <span ref={emailErrorRef}>
                  {emailForm.formState.errors.email.message} — проверьте формат,
                  например <span className="font-medium">name@example.com</span>
                </span>
              )}
            </FormError>
          </form>
        )}

        {/* Google + Apple sign-in работают на BE, но FE rows скрыты
            продукт-решением 2026-05-27 — только Telegram exposed (and it is
            now the primary CTA at the top of this screen).
            См. memory/identity-management-fe-hidden.md и
            isOAuthIdentityConnectEnabled() при включении. */}

        {/* No mode-keyed remount: the invisible widget must persist across the
            phone↔email switch (a changing key would tear it down and re-register
            its execute(), which is the visible-checkbox reset the user hit).
            SmartCaptcha has no per-action token binding, so the action is moot;
            it's kept only for the Turnstile fallback. */}
        <CaptchaWidget
          onSuccess={turnstile.onSuccess}
          onExpire={turnstile.onExpire}
          registerExecute={turnstile.registerExecute}
          action={phoneAuthOn && mode === 'phone' ? TurnstileActions.PHONE_OTP_REQUEST : TurnstileActions.EMAIL_OTP_REQUEST}
        />

        {/* No legal checkboxes here — the dedicated AuthConsentStep collects
            full ст.9 affirmative-action consent ONLY for new users after OTP
            verify. Returning users go straight to home from /otp, no consent
            UI ever shown on subsequent logins. */}

        {/* Submit — when phone-auth is off it always submits the email form.
            Outlined rather than filled WHEN Telegram is present: two filled
            primary buttons on one screen state no preference, which is exactly
            the hierarchy this restructure exists to remove. With Telegram
            unavailable this is the only CTA on screen, so it keeps the filled
            treatment. */}
        <button
          data-testid="auth-send-code-btn"
          className={cn(
            'w-full rounded-full py-3.5 text-base font-bold transition-transform duration-200 hover:scale-[1.02] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50',
            hasSocialLogin
              ? 'border border-border-interactive text-foreground hover:border-border-focus hover:bg-surface-tinted'
              : 'bg-primary text-white hover:bg-primary/90',
          )}
          disabled={
            loading || !canSubmitOtp ||
            (phoneAuthOn && mode === 'phone' && !phoneReady) ||
            ((!phoneAuthOn || mode === 'email') && !emailValue.trim())
          }
          onClick={phoneAuthOn && mode === 'phone' ? onSubmitPhone : undefined}
          type={phoneAuthOn && mode === 'phone' ? 'button' : 'submit'}
          form={phoneAuthOn && mode === 'phone' ? undefined : 'email-form'}
        >
          {loading ? 'Отправляем...' : ctx === 'master' ? 'Войти в кабинет' : 'Получить код'}
        </button>

        {/* Passwordless magic-link — email mode only, CLIENT/MASTER only, behind
            the build flag. Routes to a dedicated step with its own Turnstile
            action (MAGIC_LINK_REQUEST). email-OTP stays the default above. */}
        {isMagicLinkEnabled() &&
          (ctx === 'client' || ctx === 'master' || ctx === 'dev') &&
          (mode === 'email' || !phoneAuthOn) && (
          <button
            type="button"
            data-testid="auth-magic-link-btn"
            onClick={onGoMagicLink}
            disabled={loading}
            className="w-full rounded-full border border-border-interactive py-3 text-sm font-medium text-text-secondary transition-colors hover:border-border-focus hover:bg-surface-tinted disabled:cursor-not-allowed disabled:opacity-50"
          >
            Войти по ссылке на email
          </button>
        )}

        {/* Micro-copy under submit — informational notice of acquaintance for
            152-ФЗ ст.6 ч.1 п.5 pre-contractual basis (sending OTP).
            Phrasing is «вы подтверждаете, что ознакомлены с …» — NOT
            «вы соглашаетесь с …». Roskomnadzor + ФАС 2025-2026 enforcement
            (156-ФЗ от 24.06.2025) no longer recognises browse-wrap
            «соглашаетесь» as valid ПДн consent. Full ст.9 affirmative
            consent collected on the dedicated consent step (new users
            only). Strings live in `lib/legalCopy.ts` — DO NOT inline
            edits here without a legal review. */}
        <p className="mt-2 text-center text-xs text-text-muted">
          {ctx === 'master' ? IDENTIFIER_DISCLOSURE.prefixMaster : IDENTIFIER_DISCLOSURE.prefixClient}{' '}
          <Link href={LEGAL_URLS.terms} target="_blank" className="text-primary hover:underline">
            {IDENTIFIER_DISCLOSURE.termsLinkText}
          </Link>
          {IDENTIFIER_DISCLOSURE.conjunction}
          <Link href={LEGAL_URLS.privacy} target="_blank" className="text-primary hover:underline">
            {IDENTIFIER_DISCLOSURE.privacyLinkText}
          </Link>
          .
        </p>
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
