'use client'

import { useEffect, useState } from 'react'
import { startAuthentication } from '@simplewebauthn/browser'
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
import { authApi } from '@/lib/api'
import { mfaApi } from '@/lib/api/mfa'
import { useAuthStore } from '@/stores/auth'
import { inlineErrorMessage } from '@/lib/inline-error'
import { CaptchaWidget } from '@/components/auth/CaptchaWidget'
import { captchaErrorMessage } from '@/lib/captcha'
import { useInvisibleCaptcha } from '@/hooks/useInvisibleCaptcha'
import { isPhoneAuthEnabled } from '@/lib/features'
import { TurnstileActions } from '@/lib/turnstile-actions'
import { toast } from 'sonner'

const STAFF_ROLES = ['ADMIN', 'SUPER_ADMIN', 'SUPPORT', 'FINANCE']

// A dismissed OS passkey prompt surfaces as NotAllowedError/AbortError — intentional, not a failure.
function isWebauthnCancellation(err: unknown): boolean {
  const name = (err as { name?: string } | null)?.name
  return name === 'NotAllowedError' || name === 'AbortError'
}

/**
 * Stage-4 step-up modal. Opens when a sensitive mutation (phone change-*,
 * email change-*, identity connect / disconnect) requires fresh re-auth.
 *
 * Flow:
 *  1. Caller invokes `useStepUp().runWithStepUp(mutationFn)`.
 *  2. The hook opens this modal pre-emptively.
 *  3. User picks channel (phone or email — whichever they have verified),
 *     requests OTP via the existing /auth/{phone|email}/request endpoints,
 *     types the OTP into this modal.
 *  4. Modal POSTs /me/auth/reauth { otp, channel } — backend plants the
 *     single-use marker.
 *  5. Modal resolves → hook invokes the wrapped mutation → backend's
 *     `requireStepUp` consumes the marker → mutation proceeds.
 *
 * Channel preference: defaults to phone if the user has both (matches
 * RU-market preference for SMS over email).
 *
 * Reusable across phone-management, email-management, and the new
 * identity-management surfaces — closes a latent Stage-3 FE gap where the
 * change-* flows had no step-up coordination.
 */
export interface StepUpModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Called after the step-up marker is successfully planted. */
  onPassed: () => void
  /**
   * Stage 4 review S-M1 — optional human-readable label for the action
   * being authorised (e.g. "Привязать Google", "Отключить Telegram").
   * Without this the modal description is generic — a phishing/social-eng
   * attack could walk a victim through confirming an OTP for an action
   * they don't realise they're authorising.
   */
  actionLabel?: string
}

export function StepUpModal({ open, onOpenChange, onPassed, actionLabel }: StepUpModalProps) {
  const user = useAuthStore((s) => s.user)
  // Phone is a usable OTP channel only while phone-auth login is live. With the
  // flag off the backend `/auth/phone/request` 404s, so never offer SMS step-up
  // even if the account still carries a number — fall back to email.
  const hasPhone = Boolean(user?.phone) && isPhoneAuthEnabled()
  const hasEmail = Boolean(user?.email)
  const isStaff = STAFF_ROLES.includes(user?.role ?? '')
  const defaultChannel: 'PHONE' | 'EMAIL' = hasPhone ? 'PHONE' : 'EMAIL'

  // Captcha gates the /auth/{phone,email}/request endpoints (SMS-bomb / brute-force defence).
  // Without it the OTP request fails with "Проверка CAPTCHA не пройдена" — the bug this modal had.
  // Shared invisible bridge: Yandex runs execute()-at-submit (no checkbox), Turnstile falls back to
  // a visible token. Mirrors MasterAuthPage / AdminAuthPage.
  const captcha = useInvisibleCaptcha()

  const [channel, setChannel] = useState<'PHONE' | 'EMAIL'>(defaultChannel)
  const [otp, setOtp] = useState('')
  const [requested, setRequested] = useState(false)
  const [requesting, setRequesting] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Enrolled staff step up with their passkey (consistent with the sticky login policy); OTP stays
  // available as a fallback. Non-staff (identity/phone management) always use OTP.
  const [usePasskey, setUsePasskey] = useState(false)
  // True while the staff enrollment probe is in flight — avoids flashing the OTP form before we
  // know whether to show the passkey button.
  const [probing, setProbing] = useState(false)

  // Probe passkey enrollment for staff when the modal opens. Best-effort — any failure leaves the
  // OTP path active so a probe error can never lock a user out of confirming.
  useEffect(() => {
    if (!open || !isStaff) return
    let cancelled = false
    setProbing(true)
    mfaApi.listCredentials()
      .then((r) => { if (!cancelled) setUsePasskey((r.data.data ?? []).length > 0) })
      .catch(() => { if (!cancelled) setUsePasskey(false) })
      .finally(() => { if (!cancelled) setProbing(false) })
    return () => { cancelled = true }
  }, [open, isStaff])

  // Reset local form state whenever the modal closes — covers BOTH the success close (via the
  // parent's handlePassed → modalOpen=false, which does not call onOpenChange) and an explicit
  // cancel. Success paths must NOT call onOpenChange(false): that clears the pending mutation
  // before handlePassed can fire it.
  useEffect(() => {
    if (!open) {
      setChannel(defaultChannel)
      setOtp('')
      setRequested(false)
      setRequesting(false)
      setSubmitting(false)
      setError(null)
      setUsePasskey(false)
      setProbing(false)
    }
  }, [open, defaultChannel])

  function handleClose(next: boolean) {
    onOpenChange(next)
  }

  async function handlePasskey() {
    if (submitting) return
    setSubmitting(true)
    setError(null)
    try {
      const opts = await authApi.reauthWebauthnOptions()
      const optsJson = opts.data.data
      if (!optsJson) throw new Error('Сервер не вернул параметры passkey')
      const requestJson = JSON.parse(optsJson) as { publicKey: Parameters<typeof startAuthentication>[0]['optionsJSON'] }
      const assertion = await startAuthentication({ optionsJSON: requestJson.publicKey })
      await authApi.reauthWebauthnVerify(JSON.stringify(assertion))
      // onPassed (NOT handleClose): closes the modal AND fires the pending mutation. Calling
      // onOpenChange(false) here would clear the pending thunk before it runs.
      onPassed()
    } catch (err) {
      if (isWebauthnCancellation(err)) return // dismissed — stay open, no error
      setError(inlineErrorMessage(err) ?? 'Не удалось подтвердить passkey')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleRequestOtp() {
    if (requesting) return
    if (!captcha.canSubmit) return
    setRequesting(true)
    setError(null)
    try {
      // Invisible captcha runs here (execute()-at-submit); visible token comes from state.
      const captchaToken = await captcha.resolveToken()
      if (channel === 'PHONE' && user?.phone) {
        await authApi.requestPhoneOtp(user.phone, captchaToken)
      } else if (channel === 'EMAIL' && user?.email) {
        await authApi.requestEmailOtp(user.email, captchaToken)
      } else {
        setError('Нет канала для подтверждения')
        return
      }
      captcha.setVisibleToken(null)
      setRequested(true)
      toast.success(channel === 'PHONE' ? 'Код отправлен в SMS' : 'Код отправлен на email')
    } catch (err) {
      captcha.setVisibleToken(null)
      setError(captchaErrorMessage(err) ?? inlineErrorMessage(err) ?? 'Не удалось отправить код')
    } finally {
      setRequesting(false)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (submitting) return
    if (otp.length !== 6) {
      setError('Введите 6-значный код')
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      await authApi.reauth(otp, channel)
      // onPassed (NOT handleClose) — see handlePasskey: closing here would drop the pending mutation.
      onPassed()
    } catch (err) {
      const inline = inlineErrorMessage(err)
      setError(inline ?? 'Неверный код')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{actionLabel ? `Подтвердите: ${actionLabel}` : 'Подтвердите действие'}</DialogTitle>
          <DialogDescription>
            Для безопасности нам нужно убедиться, что это вы. Введите код подтверждения.
          </DialogDescription>
        </DialogHeader>

        {/* Stage 4 review T-M3 — preflight guard. Without verified channel
            the user can't step up at all; show a clear message instead of
            letting them click "Отправить код" and hit the silent error
            inside handleRequestOtp. */}
        {probing ? (
          <div className="py-6 text-center text-sm text-text-muted">Загрузка…</div>
        ) : usePasskey ? (
          <div className="space-y-4">
            <Button
              type="button"
              data-testid="step-up-passkey"
              onClick={() => void handlePasskey()}
              disabled={submitting}
              className="w-full"
            >
              {submitting ? 'Проверяем…' : 'Подтвердить passkey'}
            </Button>
            <FormError id="step-up-passkey-error" className="text-xs">{error}</FormError>
            {(hasPhone || hasEmail) && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => { setUsePasskey(false); setError(null) }}
                disabled={submitting}
                className="w-full"
              >
                Использовать код вместо passkey
              </Button>
            )}
          </div>
        ) : !hasPhone && !hasEmail ? (
          <div className="rounded-md border border-state-warning/30 bg-state-warning/5 p-3 text-sm text-text-secondary">
            Добавьте email или телефон в профиле, чтобы подтверждать действия.
          </div>
        ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {hasPhone && hasEmail && (
            <div className="space-y-2">
              <Label>Куда отправить код?</Label>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant={channel === 'PHONE' ? 'default' : 'outline'}
                  onClick={() => { setChannel('PHONE'); setRequested(false); captcha.setVisibleToken(null) }}
                  disabled={requesting || submitting}
                  className="flex-1"
                >
                  SMS
                </Button>
                <Button
                  type="button"
                  variant={channel === 'EMAIL' ? 'default' : 'outline'}
                  onClick={() => { setChannel('EMAIL'); setRequested(false); captcha.setVisibleToken(null) }}
                  disabled={requesting || submitting}
                  className="flex-1"
                >
                  Email
                </Button>
              </div>
            </div>
          )}

          {/* Captcha gates the OTP request. Invisible (Yandex) → no checkbox, execute()-at-submit
              via registerExecute; visible (Turnstile) → token via onSuccess. Action matches the
              channel's backend endpoint (PHONE_OTP_REQUEST / EMAIL_OTP_REQUEST). Always mounted so
              the "Отправить код повторно" path can resolve a fresh token too. */}
          <CaptchaWidget
            action={channel === 'PHONE' ? TurnstileActions.PHONE_OTP_REQUEST : TurnstileActions.EMAIL_OTP_REQUEST}
            onSuccess={captcha.setVisibleToken}
            onExpire={() => captcha.setVisibleToken(null)}
            onError={() => captcha.setVisibleToken(null)}
            onTimeout={() => captcha.setVisibleToken(null)}
            registerExecute={captcha.registerExecute}
          />

          {/* The request button is gated on the captcha. Until it resolves the
              button is simply dead with nothing said — state the reason.
              announce={false}: this flips as the widget resolves, not as the
              result of a user submit. */}
          <FormError id="step-up-captcha-blocked" announce={false} className="text-xs">
            {!captcha.canSubmit && !requesting ? 'Пройдите проверку, чтобы отправить код' : null}
          </FormError>

          {!requested && (
            <Button
              type="button"
              data-testid="step-up-request-otp"
              onClick={handleRequestOtp}
              disabled={requesting || !captcha.canSubmit}
              aria-describedby={!captcha.canSubmit ? 'step-up-captcha-blocked' : undefined}
              className="w-full"
            >
              {requesting ? 'Отправляем…' : 'Отправить код'}
            </Button>
          )}

          {requested && (
            <div className="space-y-1.5">
              <Label htmlFor="step-up-otp">Код подтверждения</Label>
              <Input
                id="step-up-otp"
                data-testid="step-up-otp-input"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="\d{6}"
                maxLength={6}
                placeholder="• • • • • •"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                disabled={submitting}
                className="text-center font-mono text-2xl tracking-[0.4em]"
                autoFocus // eslint-disable-line jsx-a11y/no-autofocus
                error={error}
                errorId="step-up-error"
                aria-describedby={otp.length !== 6 ? 'step-up-otp-blocked' : undefined}
              />
              {/* Submit stays disabled until 6 digits are in. announce={false} —
                  it tracks every keystroke. */}
              <FormError id="step-up-otp-blocked" announce={false} className="text-xs">
                {!error && otp.length !== 6 ? 'Введите 6-значный код' : null}
              </FormError>
            </div>
          )}

          <FormError id="step-up-error" className="text-xs">{error}</FormError>

          {requested && (
            <>
              <Button
                type="submit"
                data-testid="step-up-submit"
                disabled={submitting || otp.length !== 6}
                aria-describedby={otp.length !== 6 ? 'step-up-otp-blocked' : undefined}
                className="w-full"
              >
                {submitting ? 'Проверяем…' : 'Подтвердить'}
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={handleRequestOtp}
                disabled={requesting || submitting || !captcha.canSubmit}
                className="w-full"
              >
                Отправить код повторно
              </Button>
            </>
          )}
        </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
