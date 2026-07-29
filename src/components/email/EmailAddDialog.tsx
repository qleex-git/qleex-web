'use client'

import { useState } from 'react'
import { isValidEmail, normalizeEmail } from '@/lib/email'
import axios from 'axios'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FormError } from '@/components/ui/form-error'
import { ChevronLeft } from 'lucide-react'
import { useRequestAddEmail, useVerifyAddEmail } from '@/hooks/useEmailManagement'
import { CaptchaWidget } from '@/components/auth/CaptchaWidget'
import { TurnstileActions } from '@/lib/turnstile-actions'
import { captchaErrorMessage } from '@/lib/captcha'
import { useInvisibleCaptcha } from '@/hooks/useInvisibleCaptcha'
import { toast } from 'sonner'

/**
 * Modal that walks a user through adding a verified email to their account.
 *
 * Two-step flow inside one dialog:
 *  1. `email`  — input the address, hit "Send code" → backend issues OTP.
 *  2. `code`   — 6-digit OTP entry, hit "Confirm" → backend creates the
 *                verified `UserAuthIdentity(EMAIL, …)` and we resolve.
 *
 * Triggered from two places:
 *  - [EmailMissingBanner] (Phase 1 nudge) — user clicks "Add email".
 *  - `useBookingFlow.handleConfirm` catch path — backend rejects booking with
 *    `EMAIL_REQUIRED_FOR_BOOKING`. The dialog opens, on success the booking
 *    flow retries `handleConfirm` automatically (`onVerified` callback).
 *
 * Honeypot field is a `<input name="website">` positioned off-screen via
 * `position: absolute; left: -9999px` plus `aria-hidden="true"` and
 * `tabIndex={-1}` so screen readers and keyboard users skip it; only naive
 * automated spam bots that read the DOM and fill every visible-named input
 * touch it. Submit handler short-circuits on truthy value with NO backend
 * call (no timing oracle for whether the honeypot was the trigger). The
 * backend does not yet read this signal (plan §9.6 — Turnstile + honeypot
 * combo) so today the field's only effect is the local short-circuit.
 */
export interface EmailAddDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /**
   * Fires after the verify-add round-trip succeeds. Caller typically
   * re-runs whatever blocked operation (e.g. `bookingFlow.handleConfirm`).
   */
  onVerified?: () => void
  /**
   * Optional `details.reason` from the EMAIL_REQUIRED_FOR_BOOKING error
   * payload. `SUPPRESSED` switches the title + helper copy to "your address
   * is bouncing — pick a different one"; default + `MISSING` use the
   * standard add-email prompt.
   */
  reason?: 'MISSING' | 'SUPPRESSED'
}

type Step = 'email' | 'code'

// Stable ids so `aria-describedby` on the control always points at the live node.
const EMAIL_ERROR_ID = 'email-add-input-error'
const CODE_ERROR_ID = 'email-add-code-error'

export function EmailAddDialog({ open, onOpenChange, onVerified, reason = 'MISSING' }: EmailAddDialogProps) {
  const [step, setStep] = useState<Step>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [emailError, setEmailError] = useState<string | null>(null)
  const [codeError, setCodeError] = useState<string | null>(null)
  const [honeypot, setHoneypot] = useState('') // see KDoc
  // Captcha bridge — invisible (Yandex, execute()-at-submit, button NOT gated on
  // a token) / visible (Turnstile, token via onSuccess) / none (gate is a no-op).
  // Matches the AuthSheet useAuthFlow pattern; no sentinel string travels the wire.
  const captcha = useInvisibleCaptcha()
  // Surfaces a recoverable error when the Turnstile script fails (CDN blocked,
  // corp firewall) or times out — without this the submit button stays
  // permanently disabled with no explanation.
  const [turnstileError, setTurnstileError] = useState<string | null>(null)
  // Increments on reset to force the Turnstile widget to remount so a
  // cancelled-mid-flow user gets a fresh challenge on the next open.
  const [turnstileResetTick, setTurnstileResetTick] = useState(0)

  const requestAdd = useRequestAddEmail()
  const verifyAdd = useVerifyAddEmail()

  function reset() {
    setStep('email')
    setEmail('')
    setCode('')
    setEmailError(null)
    setCodeError(null)
    setHoneypot('')
    captcha.setVisibleToken(null)
    setTurnstileError(null)
    setTurnstileResetTick((t) => t + 1)
  }

  function handleClose(next: boolean) {
    onOpenChange(next)
    if (!next) reset()
  }

  async function handleSubmitEmail(e: React.FormEvent) {
    e.preventDefault()
    setEmailError(null)
    if (honeypot) {
      // Bot filled the hidden field — pretend success but don't actually call
      // the backend. Avoids leaking that the honeypot exists via timing.
      return
    }
    // Normalise, never validate the raw field — a keyboard suggestion appends a
    // trailing space and a paste can carry a NBSP / zero-width char (lib/email).
    const trimmed = normalizeEmail(email)
    if (!isValidEmail(trimmed)) {
      setEmailError('Введите корректный email')
      return
    }
    try {
      // Invisible captcha runs here (execute()-at-submit); visible token from state.
      const captchaToken = await captcha.resolveToken()
      await requestAdd.mutateAsync({ email: trimmed, turnstileToken: captchaToken })
      captcha.setVisibleToken(null)
      setStep('code')
    } catch (err) {
      captcha.setVisibleToken(null)
      // Captcha-specific message takes priority; otherwise specific-error inline
      // display (toast already fired by useRequestAddEmail for API errors).
      const captchaMsg = captchaErrorMessage(err)
      if (captchaMsg) { setEmailError(captchaMsg); return }
      const inline = inlineErrorMessage(err)
      if (inline) setEmailError(inline)
    }
  }

  async function handleSubmitCode(e: React.FormEvent) {
    e.preventDefault()
    setCodeError(null)
    if (code.length !== 6) {
      setCodeError('Введите 6-значный код')
      return
    }
    try {
      await verifyAdd.mutateAsync({ email: normalizeEmail(email), code })
      toast.success('Email подтверждён')
      handleClose(false)
      onVerified?.()
    } catch (err) {
      const inline = inlineErrorMessage(err)
      if (inline) setCodeError(inline)
    }
  }

  const title = reason === 'SUPPRESSED' ? 'Этот email больше не работает' : 'Добавьте email'
  const description = reason === 'SUPPRESSED'
    ? 'Письма на ваш текущий адрес не доставляются. Привяжите другой email, чтобы получать подтверждения броней и чеки.'
    : 'Email нужен для подтверждения брони и фискального чека. Мы отправим 6-значный код.'

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2">
            {step === 'code' && (
              <button
                type="button"
                onClick={() => setStep('email')}
                aria-label="Назад"
                className="flex h-8 w-8 items-center justify-center rounded-full text-text-secondary transition-colors hover:bg-surface-tinted"
              >
                <ChevronLeft size={16} />
              </button>
            )}
            <DialogTitle>{title}</DialogTitle>
          </div>
          <DialogDescription>
            {step === 'email' ? description : <>Мы отправили код на <span className="font-medium text-foreground">{email}</span></>}
          </DialogDescription>
        </DialogHeader>

        {step === 'email' ? (
          <form onSubmit={handleSubmitEmail} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="email-add-input">Ваш email</Label>
              <Input
                id="email-add-input"
                data-testid="email-add-input"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(normalizeEmail(e.target.value))}
                disabled={requestAdd.isPending}
                error={emailError}
                errorId={EMAIL_ERROR_ID}
              />
              {/* Submit-time validation only (never on keystroke) → role="alert"
                  fires once per failed submit, no screen-reader spam. */}
              <FormError id={EMAIL_ERROR_ID} className="text-xs">{emailError}</FormError>
            </div>
            {/*
              Honeypot — visually hidden, accessible-tree hidden via aria-hidden + tabIndex=-1.
              `name=website` is a spam-bait field name; legit users never see/fill it.
              Submit handler short-circuits on truthy value.
            */}
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
              className="absolute left-[-9999px] h-0 w-0"
              data-testid="email-add-honeypot"
            />
            {/* `key` rebuilds the widget on reset() so a cancelled flow gets a
                fresh challenge instead of inheriting an expired/solved widget. */}
            <CaptchaWidget
              key={turnstileResetTick}
              action={TurnstileActions.EMAIL_ADD_REQUEST}
              onSuccess={(t) => { captcha.setVisibleToken(t); setTurnstileError(null) }}
              onExpire={() => captcha.setVisibleToken(null)}
              onError={() => {
                captcha.setVisibleToken(null)
                setTurnstileError('Не удалось загрузить проверку. Попробуйте обновить страницу.')
              }}
              onTimeout={() => {
                captcha.setVisibleToken(null)
                setTurnstileError('Проверка истекла. Решите её ещё раз.')
              }}
              registerExecute={captcha.registerExecute}
            />
            {/* Status region — only meaningful for the VISIBLE provider (waiting on a
                checkbox token). Invisible runs at submit, so there's nothing to wait
                on and no hint is shown. */}
            {captcha.required && !captcha.invisible && !captcha.visibleToken && !turnstileError && (
              <p role="status" aria-live="polite" className="text-xs text-text-secondary text-center">
                Подтверждаем, что вы не робот…
              </p>
            )}
            {turnstileError && (
              <p role="alert" className="text-xs text-state-error text-center">{turnstileError}</p>
            )}
            <Button
              type="submit"
              data-testid="email-add-submit"
              // Invisible captcha is NOT token-gated (execute()-at-submit) so the
              // button stays clickable; visible provider waits for a token; 'none'
              // short-circuits to enabled. See useInvisibleCaptcha.canSubmit.
              disabled={requestAdd.isPending || !captcha.canSubmit}
              className="w-full"
            >
              {requestAdd.isPending ? 'Отправляем…' : 'Отправить код'}
            </Button>
          </form>
        ) : (
          <form onSubmit={handleSubmitCode} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="email-add-code">Код подтверждения</Label>
              <Input
                id="email-add-code"
                data-testid="email-add-code-input"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="\d{6}"
                maxLength={6}
                placeholder="• • • • • •"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                disabled={verifyAdd.isPending}
                className="text-center font-mono text-2xl tracking-[0.4em]"
                autoFocus // eslint-disable-line jsx-a11y/no-autofocus
                error={codeError}
                errorId={CODE_ERROR_ID}
              />
              <FormError id={CODE_ERROR_ID} className="text-xs">{codeError}</FormError>
            </div>
            <Button
              type="submit"
              data-testid="email-add-verify-submit"
              disabled={verifyAdd.isPending || code.length !== 6}
              className="w-full"
            >
              {verifyAdd.isPending ? 'Проверяем…' : 'Подтвердить'}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setStep('email')}
              className="w-full"
              disabled={verifyAdd.isPending}
            >
              Изменить email
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}

/**
 * Pull the human message from a backend error envelope so it can render
 * inline next to the offending field. Returns null on any unexpected shape
 * — the `handleMutationError` toast inside the hook already covered that
 * path. Strict `typeof === 'string'` guard so a malformed response with
 * `error: { code, message }` (object instead of string) doesn't render
 * "[object Object]" via String() coercion.
 */
function inlineErrorMessage(err: unknown): string | null {
  if (!axios.isAxiosError(err)) return null
  const raw = err.response?.data?.error
  return typeof raw === 'string' && raw.length > 0 ? raw : null
}
