'use client'

import { useState } from 'react'
import { Mail, Phone, ChevronLeft, AlertCircle } from 'lucide-react'
import { maskEmail, maskPhone } from '@/lib/identifier-mask'
import { isPhoneAuthEnabled, isPhoneManagementEnabled, isIdentityManagementEnabled, isEmailManagementEnabled } from '@/lib/features'
import { ConnectedAccountsSection } from '@/components/profile/ConnectedAccountsSection'
import { inlineErrorMessage } from '@/lib/inline-error'
import { phoneChangeInlineHint } from '@/lib/phone-change-error'
import { PENDING_PHONE_CHANGE_KEY } from '@/hooks/usePhoneManagement'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FormError } from '@/components/ui/form-error'
import { useAuthStore } from '@/stores/auth'
import { authApi } from '@/lib/api'
import { useRequestChangeEmail, useConfirmChangeEmail } from '@/hooks/useEmailManagement'
import { useRequestChangePhone, useConfirmChangePhone } from '@/hooks/usePhoneManagement'
import { EmailAddDialog } from '@/components/email/EmailAddDialog'
import { PhoneAddDialog } from '@/components/profile/PhoneAddDialog'
import { PendingPhoneChangeBanner } from '@/components/profile/PendingPhoneChangeBanner'
import { SessionsSection } from '@/components/profile/SessionsSection'
import { CaptchaWidget } from '@/components/auth/CaptchaWidget'
import { TurnstileActions } from '@/lib/turnstile-actions'
import { captchaErrorMessage } from '@/lib/captcha'
import { isValidEmail, normalizeEmail } from '@/lib/email'
import { useInvisibleCaptcha } from '@/hooks/useInvisibleCaptcha'

/**
 * Account security sections — email + phone management, active sessions, connected accounts.
 * Extracted from the client `/profile/security` page so the master settings cabinet
 * (`/master/profile/security`) and the client page share ONE implementation (no duplication).
 * Returns a fragment of sections; each consumer wraps it in its own page container/header.
 * Email/phone management stay behind their feature flags.
 */
// Stable ids so each control's `aria-describedby` always points at its live message node.
const EMAIL_ERROR_ID = 'security-new-email-error'
const CODE_ERROR_ID = 'security-change-code-error'
const PHONE_ERROR_ID = 'security-new-phone-error'
const PHONE_CODE_ERROR_ID = 'security-phone-change-code-error'

export function AccountSecuritySections() {
  const user = useAuthStore((s) => s.user)
  const setUser = useAuthStore((s) => s.setUser)

  const [addOpen, setAddOpen] = useState(false)
  const [phoneAddOpen, setPhoneAddOpen] = useState(false)

  const [phoneStep, setPhoneStep] = useState<'idle' | 'phone' | 'code'>('idle')
  const [newPhone, setNewPhone] = useState('')
  const [phoneCode, setPhoneCode] = useState('')
  const [newPhoneError, setNewPhoneError] = useState<string | null>(null)
  const [phoneCodeError, setPhoneCodeError] = useState<string | null>(null)

  const [step, setStep] = useState<'idle' | 'email' | 'code'>('idle')
  const [newEmail, setNewEmail] = useState('')
  const [code, setCode] = useState('')
  const [emailError, setEmailError] = useState<string | null>(null)
  const [codeError, setCodeError] = useState<string | null>(null)
  const captcha = useInvisibleCaptcha()
  const [turnstileError, setTurnstileError] = useState<string | null>(null)
  const [turnstileResetTick, setTurnstileResetTick] = useState(0)

  const requestChange = useRequestChangeEmail()
  const confirmChange = useConfirmChangeEmail()
  const requestChangePhone = useRequestChangePhone()
  const confirmChangePhone = useConfirmChangePhone()
  const queryClient = useQueryClient()

  if (!user) return null

  async function refreshUser() {
    try {
      const res = await authApi.whoami()
      if (res.data.data) setUser(res.data.data)
    } catch {
      /* non-fatal */
    }
  }

  function resetChangeFlow() {
    setStep('idle'); setNewEmail(''); setCode(''); setEmailError(null); setCodeError(null)
    captcha.setVisibleToken(null); setTurnstileError(null); setTurnstileResetTick((t) => t + 1)
  }

  async function handleSubmitNewEmail(e: React.FormEvent) {
    e.preventDefault()
    setEmailError(null)
    // Normalise first — see lib/email (stray whitespace / NBSP from mobile input).
    const trimmed = normalizeEmail(newEmail)
    if (!isValidEmail(trimmed)) { setEmailError('Введите корректный email'); return }
    if (trimmed.toLowerCase() === user!.email?.toLowerCase()) { setEmailError('Новый email совпадает с текущим'); return }
    try {
      const captchaToken = await captcha.resolveToken()
      await requestChange.mutateAsync({ newEmail: trimmed, turnstileToken: captchaToken })
      captcha.setVisibleToken(null)
      setStep('code')
    } catch (err) {
      captcha.setVisibleToken(null)
      const captchaMsg = captchaErrorMessage(err)
      if (captchaMsg) { setEmailError(captchaMsg); return }
      const inline = inlineErrorMessage(err)
      if (inline) setEmailError(inline)
    }
  }

  async function handleSubmitCode(e: React.FormEvent) {
    e.preventDefault()
    setCodeError(null)
    if (code.length !== 6) { setCodeError('Введите 6-значный код'); return }
    try {
      await confirmChange.mutateAsync({ newEmail: normalizeEmail(newEmail), code })
      toast.success('Email изменён. На старый адрес отправлено письмо с возможностью отмены.')
      resetChangeFlow()
      await refreshUser()
    } catch (err) {
      const inline = inlineErrorMessage(err)
      if (inline) setCodeError(inline)
    }
  }

  function resetPhoneChangeFlow() {
    setPhoneStep('idle'); setNewPhone(''); setPhoneCode(''); setNewPhoneError(null); setPhoneCodeError(null)
  }

  async function handleSubmitNewPhone(e: React.FormEvent) {
    e.preventDefault()
    if (requestChangePhone.isPending) return
    if (!user?.phone) return
    setNewPhoneError(null)
    const trimmed = newPhone.trim()
    const digits = trimmed.replace(/\D/g, '')
    if (digits.length < 10) { setNewPhoneError('Введите корректный номер телефона'); return }
    const currentDigits = user.phone.replace(/\D/g, '')
    const normalisedTyped = digits.length === 11 && digits.startsWith('8') ? '7' + digits.slice(1) : digits
    if (normalisedTyped === currentDigits) { setNewPhoneError('Новый номер совпадает с текущим'); return }
    try {
      await requestChangePhone.mutateAsync({ newPhone: trimmed })
      setPhoneStep('code')
    } catch (err) {
      const typedHint = phoneChangeInlineHint(err)
      if (typedHint) {
        setNewPhoneError(typedHint)
        queryClient.invalidateQueries({ queryKey: PENDING_PHONE_CHANGE_KEY })
      } else {
        const inline = inlineErrorMessage(err)
        if (inline) setNewPhoneError(inline)
      }
    }
  }

  async function handleSubmitPhoneCode(e: React.FormEvent) {
    e.preventDefault()
    if (confirmChangePhone.isPending) return
    setPhoneCodeError(null)
    if (phoneCode.length !== 6) { setPhoneCodeError('Введите 6-значный код'); return }
    try {
      await confirmChangePhone.mutateAsync({ newPhone: newPhone.trim(), code: phoneCode })
      toast.success('Номер изменён. На старый номер отправлено SMS со ссылкой для отмены (действительна 24 часа).')
      resetPhoneChangeFlow()
      await refreshUser()
    } catch (err) {
      const inline = inlineErrorMessage(err)
      if (inline) setPhoneCodeError(inline)
    }
  }

  // The phone "плашка" (card + change/add inputs) is shown only when phone-OTP
  // login is live. With NEXT_PUBLIC_PHONE_AUTH_ENABLED off the backend
  // `/api/v1/auth/phone/*` + phone-management endpoints 404, and a user must
  // not be able to attach/change a number that can't receive an SMS code.
  // Management flag still required (both must be on) — see lib/features.ts.
  const phoneSectionVisible = isPhoneManagementEnabled() && isPhoneAuthEnabled()
  // Prod audit 2026-07-29: the backend email-management surface is a Phase-0 gate
  // (@ConditionalOnProperty → 404 while off). The ADDRESS stays visible either way —
  // it is read-only and useful; only the actions that POST to those routes are gated.
  const emailActionsVisible = isEmailManagementEnabled()

  return (
    <>
      <Card asChild variant="flat">
      <section>
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-tinted text-primary">
            <Mail size={18} />
          </div>
          <div>
            <h2 className="font-medium text-foreground">Email</h2>
            <p data-testid="security-email-display" className="text-sm text-text-secondary font-mono">
              {user.email ? maskEmail(user.email) : 'Email не привязан'}
            </p>
          </div>
        </div>

        {!user.email && emailActionsVisible && (
          <Button type="button" data-testid="security-add-email" onClick={() => setAddOpen(true)} className="w-full sm:w-auto">
            Добавить email
          </Button>
        )}

        {user.email && emailActionsVisible && step === 'idle' && (
          <Button type="button" variant="outline" data-testid="security-change-email-trigger" onClick={() => setStep('email')} className="w-full sm:w-auto">
            Сменить email
          </Button>
        )}

        {user.email && step === 'email' && (
          <form onSubmit={handleSubmitNewEmail} className="mt-4 space-y-3" noValidate>
            <div className="rounded-xl border border-state-warning/20 bg-state-warning/10 p-3 text-xs text-state-warning flex gap-2">
              <AlertCircle size={14} className="shrink-0 mt-0.5" />
              <p>После смены на старый адрес придёт письмо с возможностью отмены в течение 24 часов. Между сменами действует ограничение 48 часов.</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="security-new-email">Новый email</Label>
              <Input id="security-new-email" data-testid="security-new-email-input" type="email" inputMode="email" autoComplete="email" placeholder="new@example.com" value={newEmail} onChange={(e) => setNewEmail(normalizeEmail(e.target.value))} disabled={requestChange.isPending} error={emailError} errorId={EMAIL_ERROR_ID} />
              {/* Validated on submit only → role="alert" announces once per attempt. */}
              <FormError id={EMAIL_ERROR_ID} className="text-xs">{emailError}</FormError>
            </div>
            <CaptchaWidget
              key={turnstileResetTick}
              action={TurnstileActions.EMAIL_CHANGE_REQUEST}
              onSuccess={(t) => { captcha.setVisibleToken(t); setTurnstileError(null) }}
              onExpire={() => captcha.setVisibleToken(null)}
              onError={() => { captcha.setVisibleToken(null); setTurnstileError('Не удалось загрузить проверку. Попробуйте обновить страницу.') }}
              onTimeout={() => { captcha.setVisibleToken(null); setTurnstileError('Проверка истекла. Решите её ещё раз.') }}
              registerExecute={captcha.registerExecute}
            />
            {captcha.required && !captcha.invisible && !captcha.visibleToken && !turnstileError && (
              <p role="status" aria-live="polite" className="text-xs text-text-secondary">Подтверждаем, что вы не робот…</p>
            )}
            {turnstileError && <p role="alert" className="text-xs text-state-error">{turnstileError}</p>}
            <div className="flex gap-2">
              <Button type="submit" data-testid="security-change-submit" disabled={requestChange.isPending || !captcha.canSubmit}>
                {requestChange.isPending ? 'Отправляем…' : 'Отправить код'}
              </Button>
              <Button type="button" variant="ghost" onClick={resetChangeFlow} disabled={requestChange.isPending}>Отмена</Button>
            </div>
          </form>
        )}

        {user.email && step === 'code' && (
          <form onSubmit={handleSubmitCode} className="mt-4 space-y-3" noValidate>
            <p className="text-sm text-text-secondary">Мы отправили код на <span className="font-medium text-foreground">{newEmail}</span></p>
            <div className="space-y-1.5">
              <Label htmlFor="security-change-code">Код подтверждения</Label>
              <Input id="security-change-code" data-testid="security-change-code-input" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} placeholder="• • • • • •" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} disabled={confirmChange.isPending} className="text-center font-mono text-2xl tracking-[0.4em]" autoFocus /* eslint-disable-line jsx-a11y/no-autofocus */ error={codeError} errorId={CODE_ERROR_ID} />
              <FormError id={CODE_ERROR_ID} className="text-xs">{codeError}</FormError>
            </div>
            <div className="flex gap-2">
              <Button type="submit" data-testid="security-change-confirm" disabled={confirmChange.isPending || code.length !== 6}>
                {confirmChange.isPending ? 'Проверяем…' : 'Подтвердить'}
              </Button>
              <Button type="button" variant="ghost" onClick={() => setStep('email')} disabled={confirmChange.isPending} aria-label="Изменить email">
                <ChevronLeft size={14} className="mr-1" /> Назад
              </Button>
            </div>
          </form>
        )}
      </section>
      </Card>

      {phoneSectionVisible && <PendingPhoneChangeBanner />}

      {phoneSectionVisible && (
        <Card asChild variant="flat" className="mt-4">
        <section data-testid="security-phone-section">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-tinted text-primary">
              <Phone size={18} />
            </div>
            <div>
              <h2 className="font-medium text-foreground">Телефон</h2>
              <p data-testid="security-phone-display" className="text-sm text-text-secondary font-mono">
                {user.phone ? maskPhone(user.phone) : 'Телефон не привязан'}
              </p>
            </div>
          </div>

          {!user.phone && (
            <Button type="button" variant="outline" data-testid="security-add-phone" className="w-full sm:w-auto" onClick={() => setPhoneAddOpen(true)}>
              Добавить телефон
            </Button>
          )}

          {user.phone && phoneStep === 'idle' && (
            <Button type="button" variant="outline" data-testid="security-change-phone" className="w-full sm:w-auto" onClick={() => setPhoneStep('phone')}>
              Сменить телефон
            </Button>
          )}

          {user.phone && phoneStep === 'phone' && (
            <form onSubmit={handleSubmitNewPhone} className="space-y-3" noValidate>
              <div className="rounded-xl border border-state-warning/30 bg-state-warning/5 p-3 text-xs text-text-secondary" role="note">
                <AlertCircle size={14} className="float-left mr-2 mt-0.5 text-state-warning" />
                После смены на старый номер придёт SMS со ссылкой для отмены — действует 24 часа.
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="new-phone-input">Новый номер</Label>
                <Input id="new-phone-input" data-testid="security-new-phone-input" type="tel" inputMode="tel" autoComplete="tel" placeholder="+7 999 123-45-67" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} disabled={requestChangePhone.isPending} error={newPhoneError} errorId={PHONE_ERROR_ID} />
                <FormError id={PHONE_ERROR_ID} className="text-xs">{newPhoneError}</FormError>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="submit" data-testid="security-new-phone-submit" disabled={requestChangePhone.isPending}>
                  {requestChangePhone.isPending ? 'Отправляем…' : 'Отправить код'}
                </Button>
                <Button type="button" variant="ghost" onClick={resetPhoneChangeFlow} disabled={requestChangePhone.isPending}>
                  <ChevronLeft size={14} className="mr-1" /> Назад
                </Button>
              </div>
            </form>
          )}

          {user.phone && phoneStep === 'code' && (
            <form onSubmit={handleSubmitPhoneCode} className="space-y-3" noValidate>
              <div className="space-y-1.5">
                <Label htmlFor="phone-change-code">Код из SMS</Label>
                <p className="text-xs text-text-secondary">Мы отправили код на <span className="font-medium text-foreground">{newPhone.trim()}</span></p>
                <Input id="phone-change-code" data-testid="security-phone-change-code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} placeholder="• • • • • •" value={phoneCode} onChange={(e) => setPhoneCode(e.target.value.replace(/\D/g, '').slice(0, 6))} disabled={confirmChangePhone.isPending} className="text-center font-mono text-2xl tracking-[0.4em]" autoFocus /* eslint-disable-line jsx-a11y/no-autofocus */ error={phoneCodeError} errorId={PHONE_CODE_ERROR_ID} />
                <FormError id={PHONE_CODE_ERROR_ID} className="text-xs">{phoneCodeError}</FormError>
              </div>
              <div className="rounded-xl border border-state-warning/30 bg-state-warning/5 p-3 text-xs text-text-secondary" role="note">
                <AlertCircle size={14} className="float-left mr-2 mt-0.5 text-state-warning" />
                После смены на старый номер придёт SMS со ссылкой для отмены — действует 24 часа.
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="submit" data-testid="security-phone-change-confirm" disabled={confirmChangePhone.isPending || phoneCode.length !== 6}>
                  {confirmChangePhone.isPending ? 'Проверяем…' : 'Подтвердить смену'}
                </Button>
                <Button type="button" variant="ghost" onClick={resetPhoneChangeFlow} disabled={confirmChangePhone.isPending}>
                  <ChevronLeft size={14} className="mr-1" /> Назад
                </Button>
              </div>
            </form>
          )}
        </section>
        </Card>
      )}

      <SessionsSection />

      {isIdentityManagementEnabled() && <ConnectedAccountsSection />}

      {emailActionsVisible && <EmailAddDialog open={addOpen} onOpenChange={setAddOpen} onVerified={refreshUser} />}
      <PhoneAddDialog open={phoneAddOpen} onOpenChange={setPhoneAddOpen} onVerified={refreshUser} />
    </>
  )
}
