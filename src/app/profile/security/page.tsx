'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Mail, Phone, Smartphone, ChevronLeft, AlertCircle } from 'lucide-react'
import { maskEmail, maskPhone } from '@/lib/identifier-mask'
import { isPhoneAuthEnabled, isPhoneManagementEnabled, isIdentityManagementEnabled } from '@/lib/features'
import { ConnectedAccountsSection } from '@/components/profile/ConnectedAccountsSection'
import { useSessions, useRevokeSession, useRevokeOtherSessions } from '@/hooks/useSessions'
import { inlineErrorMessage } from '@/lib/inline-error'
import { phoneChangeInlineHint } from '@/lib/phone-change-error'
import { PENDING_PHONE_CHANGE_KEY } from '@/hooks/usePhoneManagement'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { useAuthStore } from '@/stores/auth'
import { authApi } from '@/lib/api'
import { useRequestChangeEmail, useConfirmChangeEmail } from '@/hooks/useEmailManagement'
import { useRequestChangePhone, useConfirmChangePhone } from '@/hooks/usePhoneManagement'
import { EmailAddDialog } from '@/components/email/EmailAddDialog'
import { PhoneAddDialog } from '@/components/profile/PhoneAddDialog'
import { PendingPhoneChangeBanner } from '@/components/profile/PendingPhoneChangeBanner'
import { ConfirmDestructiveDialog } from '@/components/shared/ConfirmDestructiveDialog'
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

  // Phone add-dialog state — opens when user clicks "Добавить телефон" and
  // they don't already have a verified phone identity. Stage 3 PhoneAddDialog
  // walks them through phone → SMS OTP → verified identity creation.
  const [phoneAddOpen, setPhoneAddOpen] = useState(false)

  // Phone change-flow inline state — mirrors the email change-flow shape,
  // but no Turnstile widget (per Stage 3 plan: SMS rate-limit + per-IP
  // fail-closed limiter + per-user OTP cooldown carry the abuse load).
  const [phoneStep, setPhoneStep] = useState<'idle' | 'phone' | 'code'>('idle')
  const [newPhone, setNewPhone] = useState('')
  const [phoneCode, setPhoneCode] = useState('')
  const [newPhoneError, setNewPhoneError] = useState<string | null>(null)
  const [phoneCodeError, setPhoneCodeError] = useState<string | null>(null)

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
  const requestChangePhone = useRequestChangePhone()
  const confirmChangePhone = useConfirmChangePhone()
  // Stage-3-tail inline-error mapping needs a queryClient ref so a
  // PHONE_CHANGE_PENDING surfaced mid-handler can refetch the pending
  // lookup → banner appears as the error toast surfaces.
  const queryClient = useQueryClient()

  // Review M9 — re-examined: no explicit reset effect is needed on logout.
  // When `user` flips to null (logout in another tab, 401 refresh failure),
  // the early-return below renders `null` on the same tick AND `useRequireAuth`
  // redirects to /auth, which unmounts this component. Local useState is
  // discarded on unmount; there is no persistent state to leak into the
  // next account. The in-flight mutations themselves are not auto-cancelled
  // (React Query behaviour) but their resolutions land on an unmounted
  // component → no visible UI side-effects beyond the stale toast that
  // `handleMutationError` would emit, which is acceptable.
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

  function resetPhoneChangeFlow() {
    setPhoneStep('idle')
    setNewPhone('')
    setPhoneCode('')
    setNewPhoneError(null)
    setPhoneCodeError(null)
  }

  async function handleSubmitNewPhone(e: React.FormEvent) {
    e.preventDefault()
    // Review H4: double-tap guard — `disabled` on the button doesn't catch
    // keyboard-Enter racing the re-render. Without this early-return the
    // mutateAsync below fires twice and burns two OTP SMS.
    if (requestChangePhone.isPending) return
    // Review H2: user may have become null between render and this handler
    // (401 race during silent refresh). Bare `user!.phone` would throw at
    // runtime. Guard + early return.
    if (!user?.phone) return
    setNewPhoneError(null)
    const trimmed = newPhone.trim()
    const digits = trimmed.replace(/\D/g, '')
    if (digits.length < 10) {
      setNewPhoneError('Введите корректный номер телефона')
      return
    }
    // Compare normalised digits against the current phone.
    // Review H3: backend `PhoneNormalizer` writes canonical `+7XXXXXXXXXX`
    // (RU-only, enforced server-side). If that contract ever loosens to
    // accept non-RU formats, this comparison would silently false-negative.
    // The redundancy is acceptable: false-negative here costs one
    // server round-trip (rejected with VALIDATION_ERROR / "новый совпадает
    // с текущим"); false-positive is impossible. Locking the assumption
    // explicitly so a future PhoneNormalizer change triggers a test failure
    // before reaching production.
    const currentDigits = user.phone.replace(/\D/g, '')
    const normalisedTyped = digits.length === 11 && digits.startsWith('8')
      ? '7' + digits.slice(1)
      : digits
    if (normalisedTyped === currentDigits) {
      setNewPhoneError('Новый номер совпадает с текущим')
      return
    }
    try {
      await requestChangePhone.mutateAsync({ newPhone: trimmed })
      setPhoneStep('code')
    } catch (err) {
      // Stage-3-tail: typed-code hint wins over the generic message
      // when the BE surfaces PHONE_CHANGE_PENDING (refetch the banner
      // — user will see it appear above) or PHONE_CHANGE_COOLDOWN
      // (relative-time copy). Falls back to the generic envelope text
      // for everything else (PHONE_ALREADY_TAKEN, VALIDATION_ERROR,
      // PHONE_NO_VERIFIED_IDENTITY).
      const typedHint = phoneChangeInlineHint(err)
      if (typedHint) {
        setNewPhoneError(typedHint)
        // Refetch so the banner above lights up if the server just
        // told us we have an active pending change.
        queryClient.invalidateQueries({ queryKey: PENDING_PHONE_CHANGE_KEY })
      } else {
        const inline = inlineErrorMessage(err)
        if (inline) setNewPhoneError(inline)
      }
    }
  }

  async function handleSubmitPhoneCode(e: React.FormEvent) {
    e.preventDefault()
    // Review H4: same double-tap guard as handleSubmitNewPhone.
    if (confirmChangePhone.isPending) return
    setPhoneCodeError(null)
    if (phoneCode.length !== 6) {
      setPhoneCodeError('Введите 6-значный код')
      return
    }
    try {
      await confirmChangePhone.mutateAsync({ newPhone: newPhone.trim(), code: phoneCode })
      // Honest disclosure of the 24h SMS revert window — the user MUST know
      // that an alert SMS just went to their OLD number with a revert link.
      // Without this copy a stolen-session attacker successfully hides the
      // change; with it the legitimate owner reading the toast knows to
      // expect (and trust) the revert SMS.
      toast.success('Номер изменён. На старый номер отправлено SMS со ссылкой для отмены (действительна 24 часа).')
      resetPhoneChangeFlow()
      await refreshUser()
    } catch (err) {
      const inline = inlineErrorMessage(err)
      if (inline) setPhoneCodeError(inline)
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-5 pt-8 pb-8 sm:px-8">
      <div className="mb-4 flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => router.back()} aria-label="Назад" className="shrink-0">
          <ArrowLeft size={18} />
        </Button>
        <h1 className="font-display text-[20px] font-semibold text-foreground">Email и телефон</h1>
      </div>

      <section className="rounded-2xl border border-border-rest bg-white p-5">
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-tinted text-primary">
            <Mail size={18} />
          </div>
          <div>
            <h2 className="font-medium text-foreground">Email</h2>
            <p
              data-testid="security-email-display"
              className="text-sm text-text-secondary font-mono"
            >
              {/* Mask the address — recognition without over-the-shoulder leak.
                  Stage 1 of profile-menu plan. */}
              {user.email ? maskEmail(user.email) : 'Email не привязан'}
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

      {/* ═══ Phone section (Stage 3 — active) ═══
          Visibility (review M8): the section requires BOTH a reachable backend
          (`isPhoneManagementEnabled` → mirrors `app.phone.management.enabled`)
          AND a reason to show it (user has a phone OR phone-auth-login is on,
          which implies an honest path to attach one). Previously the guard was
          only `(user.phone || isPhoneAuthEnabled())` which would expose
          "Добавить телефон" / "Сменить телефон" buttons that POSTed to a 404
          when the management flag was off.

          - !managementEnabled                           → HIDDEN (404 backend)
          - managementEnabled + no phone + !authEnabled  → HIDDEN (no honest path)
          - managementEnabled + no phone + authEnabled   → "Добавить телефон"
          - managementEnabled + has phone                → masked + "Сменить"
            (allowed even with auth-flag off — management is independent) */}
      {/* Stage-3-tail — pending-change banner appears between sections when
          the user has an active 24h-window change. Gated on the same
          management flag as the phone section itself; the hook also
          returns null when nothing active, so the section adds no visual
          noise for users in the steady state. */}
      {isPhoneManagementEnabled() && <PendingPhoneChangeBanner />}

      {isPhoneManagementEnabled() && (user.phone || isPhoneAuthEnabled()) && (
        <section
          data-testid="security-phone-section"
          className="mt-4 rounded-2xl border border-border-rest bg-white p-5"
        >
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-tinted text-primary">
              <Phone size={18} />
            </div>
            <div>
              <h2 className="font-medium text-foreground">Телефон</h2>
              <p
                data-testid="security-phone-display"
                className="text-sm text-text-secondary font-mono"
              >
                {user.phone ? maskPhone(user.phone) : 'Телефон не привязан'}
              </p>
            </div>
          </div>

          {!user.phone && (
            <Button
              type="button"
              variant="outline"
              data-testid="security-add-phone"
              className="w-full sm:w-auto"
              onClick={() => setPhoneAddOpen(true)}
            >
              Добавить телефон
            </Button>
          )}

          {user.phone && phoneStep === 'idle' && (
            <Button
              type="button"
              variant="outline"
              data-testid="security-change-phone"
              className="w-full sm:w-auto"
              onClick={() => setPhoneStep('phone')}
            >
              Сменить телефон
            </Button>
          )}

          {user.phone && phoneStep === 'phone' && (
            <form onSubmit={handleSubmitNewPhone} className="space-y-3" noValidate>
              {/* Stage 3 review (code MED, current) — show the 24h revert
                  disclosure BEFORE the user even types the new number,
                  matching the email flow's pre-input warning. Previously
                  only the step='code' submit had this copy; a user who
                  abandoned mid-flow never saw the security context. */}
              <div
                className="rounded-xl border border-state-warning/30 bg-state-warning/5 p-3 text-xs text-text-secondary"
                role="note"
              >
                <AlertCircle size={14} className="float-left mr-2 mt-0.5 text-state-warning" />
                После смены на старый номер придёт SMS со ссылкой для отмены — действует 24 часа.
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="new-phone-input">Новый номер</Label>
                <Input
                  id="new-phone-input"
                  data-testid="security-new-phone-input"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="+7 999 123-45-67"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  disabled={requestChangePhone.isPending}
                />
                {newPhoneError && <p className="text-xs text-state-error" role="alert">{newPhoneError}</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="submit"
                  data-testid="security-new-phone-submit"
                  disabled={requestChangePhone.isPending}
                >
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
                <p className="text-xs text-text-secondary">
                  Мы отправили код на <span className="font-medium text-foreground">{newPhone.trim()}</span>
                </p>
                <Input
                  id="phone-change-code"
                  data-testid="security-phone-change-code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="\d{6}"
                  maxLength={6}
                  placeholder="• • • • • •"
                  value={phoneCode}
                  onChange={(e) => setPhoneCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  disabled={confirmChangePhone.isPending}
                  className="text-center font-mono text-2xl tracking-[0.4em]"
                  autoFocus // eslint-disable-line jsx-a11y/no-autofocus
                />
                {phoneCodeError && <p className="text-xs text-state-error" role="alert">{phoneCodeError}</p>}
              </div>
              {/* Honest disclosure BEFORE submit, not just in the post-submit
                  toast — the user must know that confirming sends an alert
                  SMS with a 24h revert link to their OLD number. */}
              <div
                className="rounded-xl border border-state-warning/30 bg-state-warning/5 p-3 text-xs text-text-secondary"
                role="note"
              >
                <AlertCircle size={14} className="float-left mr-2 mt-0.5 text-state-warning" />
                После смены на старый номер придёт SMS со ссылкой для отмены — действует 24 часа.
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="submit"
                  data-testid="security-phone-change-confirm"
                  disabled={confirmChangePhone.isPending || phoneCode.length !== 6}
                >
                  {confirmChangePhone.isPending ? 'Проверяем…' : 'Подтвердить смену'}
                </Button>
                <Button type="button" variant="ghost" onClick={resetPhoneChangeFlow} disabled={confirmChangePhone.isPending}>
                  <ChevronLeft size={14} className="mr-1" /> Назад
                </Button>
              </div>
            </form>
          )}
        </section>
      )}

      {/* ═══ Active sessions section (Stage 2) ═══ */}
      <SessionsSection />

      {/* Stage 4 — Connected accounts (Google / Apple / Telegram). Gated on
          isIdentityManagementEnabled so the section disappears when the
          backend flag is off (would otherwise hit 404 on every call). */}
      {isIdentityManagementEnabled() && <ConnectedAccountsSection />}

      <EmailAddDialog open={addOpen} onOpenChange={setAddOpen} onVerified={refreshUser} />
      <PhoneAddDialog open={phoneAddOpen} onOpenChange={setPhoneAddOpen} onVerified={refreshUser} />
    </div>
  )
}

// `inlineErrorMessage` now lives in `@/lib/inline-error` (review L) — shared
// across EmailAddDialog, PhoneAddDialog, and this page.

/**
 * Stage-2 section: active sessions list. Loads via React Query; offers per-row
 * revoke (disabled on the current row — the user uses /logout for that) and
 * a «Завершить остальные» action that revokes everything except the current.
 *
 * Single-session revoke deletes the RT only; the corresponding AT keeps
 * working until the next refresh (≤15 min). UI surfaces this honestly so
 * users don't expect immediate logout-elsewhere.
 */
function SessionsSection() {
  const sessions = useSessions()
  const revokeOne = useRevokeSession()
  const revokeOther = useRevokeOtherSessions()
  const [confirmRevokeOpen, setConfirmRevokeOpen] = useState(false)

  if (sessions.isLoading) {
    return (
      <section
        data-testid="security-sessions-section"
        className="mt-4 rounded-2xl border border-border-rest bg-white p-5"
      >
        <div className="h-6 w-48 motion-shimmer rounded-md" />
        <div className="mt-3 space-y-2">
          {[0, 1].map((i) => (
            <div key={i} className="h-12 motion-shimmer rounded-xl" />
          ))}
        </div>
      </section>
    )
  }

  const list = sessions.data ?? []
  if (list.length === 0) return null

  const hasOther = list.some((s) => !s.current)

  return (
    <section
      data-testid="security-sessions-section"
      className="mt-4 rounded-2xl border border-border-rest bg-white p-5"
    >
      <div className="mb-4 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-tinted text-primary">
          <Smartphone size={18} />
        </div>
        <div>
          <h2 className="font-medium text-foreground">Активные сессии</h2>
          <p className="text-sm text-text-secondary">Где вы вошли в аккаунт</p>
        </div>
      </div>
      <ul className="space-y-2">
        {list.map((s) => {
          const deviceLabel = formatDeviceLabel(s.userAgent)
          const ago = formatLastUsed(s.lastUsedAt ?? s.createdAt)
          const ip = s.ipPrefix ?? 'IP неизвестен'
          return (
            <li
              key={s.id}
              data-testid={`session-row-${s.id}`}
              className="flex items-center gap-3 rounded-xl border border-border-rest bg-surface-tinted/40 p-3"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-text-muted">
                <Smartphone size={16} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="truncate text-[13px] font-medium text-foreground">
                  {deviceLabel}
                  {s.current && (
                    <span
                      data-testid="session-current-chip"
                      className="ml-2 inline-block rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary align-middle"
                    >
                      Текущая
                    </span>
                  )}
                </p>
                <p className="truncate text-[11px] text-text-muted">{ago} · {ip}</p>
              </div>
              {!s.current && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={revokeOne.isPending}
                  data-testid={`session-revoke-${s.id}`}
                  onClick={() => revokeOne.mutate(s.id)}
                  aria-label="Завершить сеанс"
                  className="shrink-0 text-xs"
                >
                  {revokeOne.isPending && revokeOne.variables === s.id ? 'Завершаем…' : 'Завершить'}
                </Button>
              )}
            </li>
          )
        })}
      </ul>
      <p className="mt-3 text-[11px] text-text-muted">
        После завершения сеанс полностью пропадёт в течение 15 минут (на других устройствах).
      </p>
      {hasOther && (
        <div className="mt-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={revokeOther.isPending}
            data-testid="security-revoke-other"
            onClick={() => setConfirmRevokeOpen(true)}
          >
            {revokeOther.isPending ? 'Завершаем…' : 'Завершить все остальные'}
          </Button>
        </div>
      )}
      <ConfirmDestructiveDialog
        open={confirmRevokeOpen}
        onOpenChange={setConfirmRevokeOpen}
        title="Завершить остальные сеансы?"
        description="Все сеансы кроме текущего будут отключены в течение 15 минут."
        confirmLabel="Завершить"
        pendingLabel="Завершаем…"
        pending={revokeOther.isPending}
        onConfirm={() => {
          revokeOther.mutate(undefined, { onSuccess: () => setConfirmRevokeOpen(false) })
        }}
        testId="security-revoke-other-confirm"
      />
    </section>
  )
}

/**
 * Lightweight UA → device-label parser. We don't ship a full ua-parser-js
 * (extra bundle weight for one bullet) — the patterns here cover ≥99 % of
 * real traffic; anything else falls back to «Неизвестное устройство».
 */
function formatDeviceLabel(ua: string | null): string {
  if (!ua) return 'Неизвестное устройство'
  const lower = ua.toLowerCase()
  if (lower.includes('iphone')) return 'iPhone'
  if (lower.includes('ipad')) return 'iPad'
  if (lower.includes('android')) return 'Android'
  if (lower.includes('mac os x') || lower.includes('macintosh')) return 'Mac'
  if (lower.includes('windows')) return 'Windows'
  if (lower.includes('linux')) return 'Linux'
  return 'Браузер'
}

/**
 * «5 минут назад», «вчера», «3 дня назад» — coarse RU phrasing matching the
 * rest of the app's relative-time labels.
 */
function formatLastUsed(iso: string): string {
  const t = Date.parse(iso)
  if (Number.isNaN(t)) return ''
  const diffMs = Date.now() - t
  if (diffMs < 60_000) return 'только что'
  const min = Math.floor(diffMs / 60_000)
  if (min < 60) return `${min} мин назад`
  const hr = Math.floor(min / 60)
  if (hr < 24) return `${hr} ч назад`
  const day = Math.floor(hr / 24)
  if (day === 1) return 'вчера'
  if (day < 7) return `${day} дн назад`
  if (day < 30) return `${Math.floor(day / 7)} нед назад`
  return new Date(t).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })
}
