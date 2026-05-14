'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Mail, ChevronLeft, AlertCircle } from 'lucide-react'
import axios from 'axios'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { useAuthStore } from '@/stores/auth'
import { authApi } from '@/lib/api'
import { useRequestChangeEmail, useConfirmChangeEmail } from '@/hooks/useEmailManagement'
import { EmailAddDialog } from '@/components/email/EmailAddDialog'
import { TurnstileWidget } from '@/components/auth/TurnstileWidget'
import { TurnstileActions, TURNSTILE_ENABLED } from '@/lib/turnstile-actions'

/**
 * Email-management surface for users who already have a verified email and
 * want to change it. New users with no verified email yet hit
 * [EmailAddDialog] from the missing-banner / booking-flow paths instead;
 * here we render the add-flow inline if `user.email` is absent so the page
 * is a single coherent destination.
 *
 * The change-flow is two-step inline (request OTP → submit OTP) in the same
 * page rather than a dialog, because changing email is a deliberate
 * destination-reached action — not a pop-up interrupting another flow.
 *
 * Plan ref: `docs/plans/email-system.md` §1.11 (`EmailChangeForm` in
 * `/profile/security`).
 */
export default function ProfileSecurityPage() {
  const isReady = useRequireAuth()
  const router = useRouter()
  const user = useAuthStore((s) => s.user)
  const setUser = useAuthStore((s) => s.setUser)

  // Add-flow state — shown only when user.email is absent. Reuses the same
  // dialog primitive from the booking flow + banner so the OTP UX is
  // pixel-identical across surfaces.
  const [addOpen, setAddOpen] = useState(false)

  // Change-flow inline state.
  const [step, setStep] = useState<'idle' | 'email' | 'code'>('idle')
  const [newEmail, setNewEmail] = useState('')
  const [code, setCode] = useState('')
  const [emailError, setEmailError] = useState<string | null>(null)
  const [codeError, setCodeError] = useState<string | null>(null)
  // Turnstile token — null until widget invokes onSuccess. Boolean-gate via
  // TURNSTILE_ENABLED in the submit-disabled expression below; when site-key
  // unset the gate short-circuits and no header is sent. Matches
  // useAuthFlow.canSubmitOtp pattern in AuthSheet — no sentinel string ever
  // travels on the wire.
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null)
  const [turnstileError, setTurnstileError] = useState<string | null>(null)
  // Increments on resetChangeFlow to force the widget to remount with a fresh
  // challenge — the page is persistent so a cancelled-mid-flow widget would
  // otherwise stay in a solved/expired state across consecutive flow attempts.
  const [turnstileResetTick, setTurnstileResetTick] = useState(0)

  const requestChange = useRequestChangeEmail()
  const confirmChange = useConfirmChangeEmail()

  if (!isReady || !user) return null

  async function refreshUser() {
    try {
      const res = await authApi.whoami()
      if (res.data.data) setUser(res.data.data)
    } catch {
      // Non-fatal — the user can pull-to-refresh or navigate away. Toasting
      // would be noisy for a side-effect refresh that doesn't change UX.
    }
  }

  function resetChangeFlow() {
    setStep('idle')
    setNewEmail('')
    setCode('')
    setEmailError(null)
    setCodeError(null)
    setTurnstileToken(null)
    setTurnstileError(null)
    setTurnstileResetTick((t) => t + 1)
  }

  async function handleSubmitNewEmail(e: React.FormEvent) {
    e.preventDefault()
    setEmailError(null)
    const trimmed = newEmail.trim()
    if (!/^\S+@\S+\.\S+$/.test(trimmed)) {
      setEmailError('Введите корректный email')
      return
    }
    if (trimmed.toLowerCase() === user!.email?.toLowerCase()) {
      setEmailError('Новый email совпадает с текущим')
      return
    }
    try {
      await requestChange.mutateAsync({ newEmail: trimmed, turnstileToken })
      setStep('code')
    } catch (err) {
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
      await confirmChange.mutateAsync({ newEmail: newEmail.trim(), code })
      toast.success('Email изменён. На старый адрес отправлено письмо с возможностью отмены.')
      resetChangeFlow()
      await refreshUser()
    } catch (err) {
      const inline = inlineErrorMessage(err)
      if (inline) setCodeError(inline)
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-5 pt-8 pb-8 sm:px-8">
      <div className="mb-4 flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => router.back()} aria-label="Назад" className="shrink-0">
          <ArrowLeft size={18} />
        </Button>
        <h1 className="font-display text-[20px] font-semibold text-foreground">Email и безопасность</h1>
      </div>

      <section className="rounded-2xl border border-border-rest bg-white p-5">
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-tinted text-primary">
            <Mail size={18} />
          </div>
          <div>
            <h2 className="font-medium text-foreground">Email</h2>
            <p className="text-sm text-text-secondary">
              {user.email ?? 'Email не привязан'}
            </p>
          </div>
        </div>

        {!user.email && (
          <Button
            type="button"
            data-testid="security-add-email"
            onClick={() => setAddOpen(true)}
            className="w-full sm:w-auto"
          >
            Добавить email
          </Button>
        )}

        {user.email && step === 'idle' && (
          <Button
            type="button"
            variant="outline"
            data-testid="security-change-email-trigger"
            onClick={() => setStep('email')}
            className="w-full sm:w-auto"
          >
            Сменить email
          </Button>
        )}

        {user.email && step === 'email' && (
          <form onSubmit={handleSubmitNewEmail} className="mt-4 space-y-3" noValidate>
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 flex gap-2">
              <AlertCircle size={14} className="shrink-0 mt-0.5" />
              <p>
                После смены на старый адрес придёт письмо с возможностью отмены в течение 24 часов.
                Между сменами действует ограничение 48 часов.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="security-new-email">Новый email</Label>
              <Input
                id="security-new-email"
                data-testid="security-new-email-input"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="new@example.com"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                disabled={requestChange.isPending}
              />
              {emailError && <p className="text-xs text-state-error" role="alert">{emailError}</p>}
            </div>
            <TurnstileWidget
              key={turnstileResetTick}
              action={TurnstileActions.EMAIL_CHANGE_REQUEST}
              onSuccess={(t) => { setTurnstileToken(t); setTurnstileError(null) }}
              onExpire={() => setTurnstileToken(null)}
              onError={() => {
                setTurnstileToken(null)
                setTurnstileError('Не удалось загрузить проверку. Попробуйте обновить страницу.')
              }}
              onTimeout={() => {
                setTurnstileToken(null)
                setTurnstileError('Проверка истекла. Решите её ещё раз.')
              }}
            />
            {TURNSTILE_ENABLED && !turnstileToken && !turnstileError && (
              <p role="status" aria-live="polite" className="text-xs text-text-secondary">
                Подтверждаем, что вы не робот…
              </p>
            )}
            {turnstileError && (
              <p role="alert" className="text-xs text-state-error">{turnstileError}</p>
            )}
            <div className="flex gap-2">
              <Button
                type="submit"
                data-testid="security-change-submit"
                // Boolean-gate matches AuthSheet useAuthFlow.canSubmitOtp.
                disabled={requestChange.isPending || (TURNSTILE_ENABLED && !turnstileToken)}
              >
                {requestChange.isPending ? 'Отправляем…' : 'Отправить код'}
              </Button>
              <Button type="button" variant="ghost" onClick={resetChangeFlow} disabled={requestChange.isPending}>
                Отмена
              </Button>
            </div>
          </form>
        )}

        {user.email && step === 'code' && (
          <form onSubmit={handleSubmitCode} className="mt-4 space-y-3" noValidate>
            <p className="text-sm text-text-secondary">
              Мы отправили код на <span className="font-medium text-foreground">{newEmail}</span>
            </p>
            <div className="space-y-1.5">
              <Label htmlFor="security-change-code">Код подтверждения</Label>
              <Input
                id="security-change-code"
                data-testid="security-change-code-input"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="\d{6}"
                maxLength={6}
                placeholder="• • • • • •"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                disabled={confirmChange.isPending}
                className="text-center font-mono text-2xl tracking-[0.4em]"
                autoFocus // eslint-disable-line jsx-a11y/no-autofocus
              />
              {codeError && <p className="text-xs text-state-error" role="alert">{codeError}</p>}
            </div>
            <div className="flex gap-2">
              <Button
                type="submit"
                data-testid="security-change-confirm"
                disabled={confirmChange.isPending || code.length !== 6}
              >
                {confirmChange.isPending ? 'Проверяем…' : 'Подтвердить'}
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setStep('email')}
                disabled={confirmChange.isPending}
                aria-label="Изменить email"
              >
                <ChevronLeft size={14} className="mr-1" /> Назад
              </Button>
            </div>
          </form>
        )}
      </section>

      <EmailAddDialog open={addOpen} onOpenChange={setAddOpen} onVerified={refreshUser} />
    </div>
  )
}

/**
 * Same shape as EmailAddDialog.inlineErrorMessage — strict typeof guard so a
 * malformed response with `error: { code, message }` (object) doesn't render
 * "[object Object]" inline. Duplicated here intentionally; pulling into a
 * shared helper would create import-cycle risk between the dialog and the
 * page that already imports the dialog.
 */
function inlineErrorMessage(err: unknown): string | null {
  if (!axios.isAxiosError(err)) return null
  const raw = err.response?.data?.error
  return typeof raw === 'string' && raw.length > 0 ? raw : null
}
