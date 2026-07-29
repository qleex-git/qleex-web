'use client'

import { useState, useRef, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { toast } from 'sonner'
import { ChevronLeft, LogOut, UserPlus, ShieldX, Loader2, Mail, Phone, AlertTriangle } from 'lucide-react'
import { authApi } from '@/lib/api'
import { extractErrorCode } from '@/lib/api-error'
import { useAuthStore } from '@/stores/auth'
import { createSession } from '@/lib/auth-session'
import { cn } from '@/lib/utils'
import dynamic from 'next/dynamic'
import { extractError } from '@/app/auth/utils'
import { useResendTimer } from '@/hooks/useResendTimer'
import { isPhoneAuthEnabled, isMagicLinkEnabled } from '@/lib/features'
import { sanitizeReturnTo } from '@/lib/routes'
import { CaptchaWidget } from '@/components/auth/CaptchaWidget'
import { captchaErrorMessage } from '@/lib/captcha'
import { useInvisibleCaptcha } from '@/hooks/useInvisibleCaptcha'
import { AuthConsentStep } from '@/components/auth/steps/AuthConsentStep'
import { initialLegalAcceptanceState, type LegalAcceptanceState } from '@/components/auth/LegalAcceptanceCheckboxes'
import { TurnstileActions } from '@/lib/turnstile-actions'
import { makeOtpHandlers } from './utils/otpFieldHandlers'
import { isValidEmail, normalizeEmail } from '@/lib/email'

const PhoneInput = dynamic(
  () => import('@/components/auth/PhoneInput').then((m) => ({ default: m.PhoneInput })),
  { ssr: false, loading: () => null },
)

/* ── Types ────────────────────────────────────────────────────────── */

type Step = 'identifier' | 'otp' | 'consent' | 'name' | 'email-setup' | 'email-otp' | 'role-check' | 'magic-link' | 'magic-link-sent'
type Mode = 'phone' | 'email'
type RoleResult = 'loading' | 'allowed' | 'needs-profile' | 'denied'

interface MasterAuthPageProps {
  registrationContext: 'MASTER'
  returnTo: string
}

/* ── Styles ──────────────────────────────────────────────────────── */

// This page used to be a bespoke ALWAYS-dark "glass" portal — its own near-black
// gradient plus white-alpha overlays, opted out of next-themes entirely. It was
// the one login screen of four that ignored the theme, and it had to re-declare
// the whole --q-* scale inline further down just so the SHARED consent cards
// wouldn't render white-on-black. It now rides the token layer like Admin /
// Support / Client, follows the theme, and that override block is gone.
//
// `text-white` on the CTA is deliberate and NOT text-foreground: the button is
// filled with --q-primary (frozen brand violet in both themes), so its ink must
// stay white — see the primary pair in token-contrast.test.ts.
const CARD = 'rounded-2xl border border-border-rest bg-card p-8 shadow-[var(--shadow-brand-md)]'
const INPUT_CLS = 'rounded-xl border border-border-rest bg-surface-base'
const BTN = 'w-full rounded-full py-3.5 text-base font-bold text-white transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed'
const BTN_STYLE = { background: 'var(--q-primary)', boxShadow: 'var(--shadow-brand-lg)' }

/* ── Component ────────────────────────────────────────────────────── */

export function MasterAuthPage({ registrationContext, returnTo: rawReturnTo }: MasterAuthPageProps) {
  const router = useRouter()
  const { setTokens, setUser, logout } = useAuthStore()
  // Defense-in-depth: re-sanitise to avoid trust-boundary dependency on caller.
  const returnTo = sanitizeReturnTo(rawReturnTo, '/master', 'master')

  const phoneAuthOn = isPhoneAuthEnabled()
  const [step, setStep] = useState<Step>('identifier')
  const [mode, setMode] = useState<Mode>(phoneAuthOn ? 'phone' : 'email')
  const [loading, setLoading] = useState(false)

  // Phone state
  const [fullPhone, setFullPhone] = useState<string | null>(null)
  const [phoneReady, setPhoneReady] = useState(false)

  // Email state
  const [email, setEmail] = useState('')

  // OTP state
  const [otpValues, setOtpValues] = useState(['', '', '', '', '', ''])
  const otpRefs = useRef<(HTMLInputElement | null)[]>([])

  // Two-stage registration (consent step): a NEW master — or an existing CLIENT
  // logging into master.qleex.com (identities are account-context-scoped, so a
  // client has no MASTER identity yet) — comes back from verify as
  // `registration_pending`, NOT with tokens. We must collect legal consent + DOB
  // and call /auth/registration/complete, exactly like the client AuthSheet.
  // Without this the OTP-verify response had no tokens, submitOtp fell through to
  // whoami() with a null token → 401 → misleading "Неверный код". (Fix 2026-06.)
  const [pendingToken, setPendingToken] = useState<string | null>(null)
  const [legalAcceptance, setLegalAcceptance] = useState<LegalAcceptanceState>(initialLegalAcceptanceState)
  const [birthDate, setBirthDate] = useState<string | null>(null)
  const consentSubmittingRef = useRef(false)

  // Name state
  const [nameValue, setNameValue] = useState('')

  // Email setup state (post-registration)
  const [setupEmail, setSetupEmail] = useState('')
  const [setupOtpValues, setSetupOtpValues] = useState(['', '', '', '', '', ''])
  const setupOtpRefs = useRef<(HTMLInputElement | null)[]>([])

  // Role + timer
  const [roleResult, setRoleResult] = useState<RoleResult>('loading')
  const resendTimer = useResendTimer()
  const [isNewUser, setIsNewUser] = useState(false)
  // Captcha gates the OTP / magic-link request to defeat brute-force / SMS-bomb
  // against master accounts (payout settings + client data → high-value; same
  // pattern as admin/support). The shared bridge runs Yandex INVISIBLE
  // (execute()-at-submit, no token-gating) and falls back to visible Turnstile.
  const captcha = useInvisibleCaptcha()
  // Guards the request handlers against a double-tap firing a second invisible
  // execute() before the button's `loading` disable renders (CAPTCHA_SUPERSEDED).
  const requestSubmittingRef = useRef(false)

  /* ── Request OTP ───────────────────────────────────────────────── */

  async function handleRequestOtp() {
    // Defense-in-depth: phone branch is only reachable when phoneAuthOn (UI
    // hides the tab + initial mode coerced to email upstream). Explicit guard
    // mirrors Admin/SupportAuthPage so a future regression on mode flow can't
    // smuggle a 404 phone call through.
    const usePhone = mode === 'phone' && phoneAuthOn
    if (usePhone && !phoneReady) return
    if (!usePhone && !isValidEmail(email)) return
    if (!captcha.canSubmit || requestSubmittingRef.current) return
    requestSubmittingRef.current = true
    setLoading(true)
    try {
      // Invisible captcha runs here (execute()-at-submit); visible token comes from state.
      const captchaToken = await captcha.resolveToken()
      if (usePhone) {
        await authApi.requestPhoneOtp(fullPhone!, captchaToken)
      } else {
        await authApi.requestEmailOtp(email, captchaToken)
      }
      captcha.setVisibleToken(null)
      setStep('otp')
      resendTimer.start(60)
      toast.success('Код отправлен')
    } catch (err) {
      captcha.setVisibleToken(null)
      toast.error(captchaErrorMessage(err) ?? extractError(err, 'Не удалось отправить код'))
    } finally {
      requestSubmittingRef.current = false
      setLoading(false)
    }
  }

  /* ── Magic-link request ────────────────────────────────────────── */

  function goToMagicLink() {
    // Carry over a typed email; reset the STAFF_LOGIN visible token — the
    // magic-link step re-mints one bound to MAGIC_LINK_REQUEST (action-binding).
    captcha.setVisibleToken(null)
    setStep('magic-link')
  }

  async function handleRequestMagicLink() {
    if (!isValidEmail(email)) return
    if (!captcha.canSubmit || requestSubmittingRef.current) return
    requestSubmittingRef.current = true
    setLoading(true)
    try {
      const captchaToken = await captcha.resolveToken()
      await authApi.requestMagicLink(email, captchaToken)
      captcha.setVisibleToken(null)
      // Always succeeds (unified sign-in/sign-up; no enumeration) → confirmation.
      setStep('magic-link-sent')
    } catch (err) {
      captcha.setVisibleToken(null)
      toast.error(captchaErrorMessage(err) ?? extractError(err, 'Не удалось отправить ссылку'))
    } finally {
      requestSubmittingRef.current = false
      setLoading(false)
    }
  }

  /* ── OTP input handlers ────────────────────────────────────────── */

  const submitOtpRef = useRef<(code: string) => void>(() => {})
  const submitSetupOtpRef = useRef<(code: string) => void>(() => {})
  const mainOtp = makeOtpHandlers(otpValues, setOtpValues, otpRefs, (code) => submitOtpRef.current(code))
  const setupOtp = makeOtpHandlers(setupOtpValues, setSetupOtpValues, setupOtpRefs, (code) => submitSetupOtpRef.current(code))

  /* ── Verify OTP ────────────────────────────────────────────────── */

   
  const submitOtp = useCallback(async (code: string) => {
    setLoading(true)
    try {
      // Same defense-in-depth pattern as handleRequestOtp — phone branch
      // requires phoneAuthOn so a stale mode value cannot reach a 404 endpoint.
      const usePhone = mode === 'phone' && phoneAuthOn
      const res = usePhone
        ? await authApi.verifyPhoneOtp(fullPhone!, code, registrationContext)
        : await authApi.verifyEmailOtp(email, code, registrationContext)
      const tokens = res.data.data!
      // New master (or client→master) → two-stage registration: no tokens yet,
      // collect consent first. MUST be handled before createSession/setTokens
      // (which assume real tokens) — else we 401 on whoami below.
      if (tokens.result === 'registration_pending' && tokens.pendingRegistration) {
        setPendingToken(tokens.pendingRegistration.pendingToken)
        setIsNewUser(true)
        setStep('consent')
        return
      }
      await createSession(tokens.refreshToken)
      setTokens(tokens.accessToken, tokens.refreshToken)
      if (tokens.newUser) {
        setIsNewUser(true)
        setStep('name')
      } else {
        const meRes = await authApi.whoami()
        const user = meRes.data.data!
        setUser(user)
        checkRole(user.role)
      }
    } catch (err) {
      toast.error(extractError(err, 'Неверный код'))
      setOtpValues(['', '', '', '', '', ''])
      otpRefs.current[0]?.focus()
    } finally {
      setLoading(false)
    }
  }, [mode, fullPhone, email, registrationContext]) // eslint-disable-line react-hooks/exhaustive-deps
  submitOtpRef.current = submitOtp

  /* ── Consent submit (two-stage registration) ───────────────────── */

  async function submitConsent() {
    if (consentSubmittingRef.current) return
    if (!pendingToken) {
      toast.error('Сессия регистрации потеряна. Войдите заново.')
      setStep('identifier')
      return
    }
    if (!legalAcceptance.ready || !birthDate) {
      toast.error('Подтвердите обязательные согласия и укажите дату рождения.')
      return
    }
    consentSubmittingRef.current = true
    setLoading(true)
    try {
      const res = await authApi.completeRegistration(
        pendingToken,
        { acceptances: legalAcceptance.acceptances, ageDeclared: legalAcceptance.ageDeclared, birthDate },
        legalAcceptance.marketingOptIn,
      )
      const tokens = res.data.data
      if (!tokens || !tokens.accessToken || !tokens.refreshToken) {
        throw new Error('Auth response missing tokens')
      }
      await createSession(tokens.refreshToken)
      setTokens(tokens.accessToken, tokens.refreshToken)
      setPendingToken(null)
      // New master → collect name, then role-check creates the master profile.
      setStep('name')
    } catch (err) {
      toast.error(extractError(err, 'Не удалось завершить регистрацию'))
      // Stale/expired pending token → bounce back so the user re-requests an OTP
      // (which invalidates the old pending and issues a fresh one server-side).
      const code = extractErrorCode(err) ?? null
      if (code === 'REGISTRATION_PENDING_INVALID' || code === 'REGISTRATION_PENDING_EXPIRED') {
        setPendingToken(null)
        setStep('identifier')
      }
    } finally {
      consentSubmittingRef.current = false
      setLoading(false)
    }
  }

  /* ── Name submit ───────────────────────────────────────────────── */

  async function handleSubmitName() {
    if (!nameValue.trim() || nameValue.trim().length > 100) return
    setLoading(true)
    try {
      const res = await authApi.updateMe({ name: nameValue.trim() })
      // Tokens were set on the OTP step — a 2xx envelope with absent data here
      // would commit an authenticated-but-userless shell. Clear the session and
      // rethrow so the catch surfaces the error (mirrors AdminAuthPage.checkRole).
      const user = res.data.data
      if (!user) { logout(); throw new Error('updateMe returned empty data') }
      setUser(user)
      // New user — suggest email setup if they signed up with phone.
      // When phone-auth is OFF, mode is always 'email' so this branch self-skips
      // (no flag check needed); we still gate explicitly for clarity.
      if (isNewUser && mode === 'phone' && phoneAuthOn) {
        setStep('email-setup')
      } else {
        checkRole(user.role)
      }
    } catch (err) {
      toast.error(extractError(err, 'Не удалось сохранить'))
    } finally {
      setLoading(false)
    }
  }

  /* ── Email setup (post-registration) ───────────────────────────── */

  async function handleRequestSetupEmailOtp() {
    if (!isValidEmail(setupEmail)) return
    setLoading(true)
    try {
      // /auth/email/request runs captchaService.verify unconditionally — a
      // missing token 400s ("Проверка CAPTCHA не пройдена") when the provider is
      // enabled. Mint one like the main identifier/resend handlers do.
      const captchaToken = await captcha.resolveToken()
      await authApi.requestEmailOtp(setupEmail, captchaToken)
      captcha.setVisibleToken(null)
      setStep('email-otp')
      resendTimer.start(60)
      toast.success('Код отправлен на ' + setupEmail)
    } catch (err) {
      captcha.setVisibleToken(null)
      toast.error(captchaErrorMessage(err) ?? extractError(err, 'Не удалось отправить'))
    } finally {
      setLoading(false)
    }
  }

  async function submitEmailSetupOtp(code: string) {
    setLoading(true)
    try {
      await authApi.verifyEmailOtp(setupEmail, code, registrationContext)
      toast.success('Email подтверждён!')
      const meRes = await authApi.whoami()
      const user = meRes.data.data!
      setUser(user)
      checkRole(user.role)
    } catch (err) {
      toast.error(extractError(err, 'Неверный код'))
      setSetupOtpValues(['', '', '', '', '', ''])
      setupOtpRefs.current[0]?.focus()
    } finally {
      setLoading(false)
    }
  }

  submitSetupOtpRef.current = submitEmailSetupOtp

  function skipEmailSetup() {
    const { user } = useAuthStore.getState()
    if (user) checkRole(user.role)
  }

  /* ── Role check ────────────────────────────────────────────────── */

  function checkRole(role: string) {
    setStep('role-check')
    if (['MASTER', 'ADMIN', 'SUPER_ADMIN'].includes(role)) {
      setRoleResult('allowed')
      router.replace(returnTo)
      toast.success('Добро пожаловать!')
    } else {
      setRoleResult('needs-profile')
    }
  }

  /* ── Resend + Logout ───────────────────────────────────────────── */

  async function handleResend() {
    if (resendTimer.isActive || requestSubmittingRef.current) return
    if (captcha.required) {
      // The OTP screen has no captcha widget (invisible widget unmounted; visible
      // token consumed by the first request) → can't mint a fresh token here.
      // Send the user back to the identifier screen to re-challenge, mirroring the
      // staff pages and the client flow (which re-requests from the start).
      toast.error('Пройдите проверку заново')
      handleBack()
      return
    }
    requestSubmittingRef.current = true
    try {
      // No captcha (provider 'none') → resolveToken returns null.
      const captchaToken = await captcha.resolveToken()
      if (mode === 'phone' && phoneAuthOn) await authApi.requestPhoneOtp(fullPhone!, captchaToken)
      else await authApi.requestEmailOtp(email, captchaToken)
      resendTimer.start(60)
      toast.success('Код отправлен повторно')
    } catch (err) {
      toast.error(captchaErrorMessage(err) ?? extractError(err, 'Ошибка'))
    } finally {
      requestSubmittingRef.current = false
    }
  }

  function handleLogout() {
    logout()
    setStep('identifier')
    setFullPhone(null)
    setPhoneReady(false)
    setEmail('')
    setOtpValues(['', '', '', '', '', ''])
    setNameValue('')
    setRoleResult('loading')
    setIsNewUser(false)
  }

  function handleBack() {
    setStep('identifier')
    setOtpValues(['', '', '', '', '', ''])
  }

  /* ── OTP field renderer ────────────────────────────────────────── */

  function renderOtpFields(values: string[], refs: React.MutableRefObject<(HTMLInputElement | null)[]>, handlers: ReturnType<typeof makeOtpHandlers>) {
    return (
      <div className="flex justify-center gap-2.5" onPaste={handlers.onPaste}>
        {values.map((val, i) => (
          <input
            key={i}
            ref={el => { refs.current[i] = el }}
            type="text"
            aria-label={`Цифра OTP ${i + 1}`}
            inputMode="numeric"
            // SMS / email code autofill (iOS + Android + Chrome) — the client sheet
            // already hints it; the staff surfaces hand-roll their own boxes and were
            // missing it, so autofill silently did nothing here.
            autoComplete="one-time-code"
            maxLength={1}
            value={val}
            onChange={e => handlers.onChange(i, e.target.value)}
            onKeyDown={e => handlers.onKeyDown(i, e)}
            autoFocus={i === 0} // eslint-disable-line jsx-a11y/no-autofocus
            className={cn('h-14 w-11 text-center text-xl font-bold text-foreground outline-none transition-all focus:ring-2 focus:ring-[var(--q-primary)]/50', INPUT_CLS)}
          />
        ))}
      </div>
    )
  }

  /* ── Render ─────────────────────────────────────────────────────── */

  return (
    <div className="fixed inset-0 overflow-y-auto bg-surface-base">
      {/* Ambient glow */}
      <div className="pointer-events-none fixed left-1/2 top-0 -translate-x-1/2 h-[600px] w-[800px] opacity-[0.07]"
        style={{ background: 'radial-gradient(ellipse at center, var(--q-primary) 0%, transparent 70%)', filter: 'blur(80px)' }} />
      <div className="pointer-events-none fixed right-0 top-0 h-[300px] w-[400px] opacity-[0.04]"
        style={{ background: 'radial-gradient(ellipse at top right, var(--q-accent) 0%, transparent 70%)', filter: 'blur(60px)' }} />

      <div className="relative flex min-h-full items-center justify-center px-5 py-12">
        <div className="w-full max-w-[420px]">
          <div className={CARD}>

            {/* ═══ IDENTIFIER — phone/email ═══ */}
            {step === 'identifier' && (
              <div className="space-y-6">
                {/* Logo — wordmark + Master pill UNDER it (matches Admin layout) */}
                <div className="text-center">
                  <span className="font-display block text-3xl font-bold text-foreground">Qleex</span>
                  <div className="mt-2">
                    <span className="inline-block rounded-md px-2 py-0.5 text-xs font-bold uppercase tracking-wider"
                      style={{ background: 'var(--gradient-gold)', color: 'var(--q-on-accent)' }}>Master</span>
                  </div>
                  <p className="mt-2 text-sm text-text-muted">Портал для мастеров красоты</p>
                </div>

                {/* Mode tabs — hidden when phone-auth is off (email-only UX) */}
                {phoneAuthOn && (
                  <div className="flex rounded-xl bg-surface-tinted p-1">
                    {([
                      { key: 'phone' as Mode, icon: Phone, label: 'Телефон' },
                      { key: 'email' as Mode, icon: Mail, label: 'Email' },
                    ]).map(tab => (
                      <button
                        key={tab.key}
                        onClick={() => setMode(tab.key)}
                        className={cn(
                          'flex flex-1 items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition-all',
                          mode === tab.key
                            ? 'bg-card text-foreground shadow-sm'
                            : 'text-text-muted hover:text-text-secondary',
                        )}
                      >
                        <tab.icon size={15} />
                        {tab.label}
                      </button>
                    ))}
                  </div>
                )}

                {/* Phone input — gated by both mode + flag for defense-in-depth */}
                {mode === 'phone' && phoneAuthOn && (
                  <div>
                    {/* eslint-disable-next-line jsx-a11y/label-has-for, jsx-a11y/label-has-associated-control */}
                    <label className="mb-2 block text-sm font-medium text-text-secondary">Номер телефона</label>
                    <PhoneInput
                      onChange={setFullPhone}
                      onReady={setPhoneReady}
                      onSubmit={handleRequestOtp}
                      autoFocus // eslint-disable-line jsx-a11y/no-autofocus
                    />
                  </div>
                )}

                {/* Email input — also rendered when phone-auth is off (default mode) */}
                {(mode === 'email' || !phoneAuthOn) && (
                  <div>
                    {/* eslint-disable-next-line jsx-a11y/label-has-for, jsx-a11y/label-has-associated-control */}
                    <label className="mb-2 block text-sm font-medium text-text-secondary">Email</label>
                    <div className={cn('flex items-center gap-2 px-4 py-3', INPUT_CLS)}>
                      <Mail size={16} className="shrink-0 text-text-muted" />
                      <input
                        type="email"
                        inputMode="email"
                        autoComplete="email"
                        value={email}
                        // Normalise ON INPUT: a mobile keyboard suggestion appends a
                        // trailing space and an in-app-browser paste can carry a NBSP
                        // — both used to leave the CTA dim with no explanation.
                        onChange={e => setEmail(normalizeEmail(e.target.value))}
                        aria-label="Email"
                        placeholder="your@email.com"
                        className="flex-1 bg-transparent text-base text-foreground placeholder:text-text-placeholder outline-none"
                        autoFocus // eslint-disable-line jsx-a11y/no-autofocus
                        onKeyDown={e => { if (e.key === 'Enter') handleRequestOtp() }}
                      />
                    </div>
                    {/* Never leave a disabled CTA unexplained (Admin/Support already
                        render this; Master did not — the reported dead end). */}
                    {email.length > 0 && !isValidEmail(email) && (
                      <p className="mt-2 text-sm text-state-error">
                        Введите адрес целиком, например name@example.com
                      </p>
                    )}
                  </div>
                )}

                {/* Captcha gates the OTP request. Invisible (Yandex) → no checkbox,
                    execute()-at-submit via registerExecute; visible (Turnstile) →
                    token via onSuccess. See AdminAuthPage for rationale. */}
                <CaptchaWidget
                  action={TurnstileActions.STAFF_LOGIN}
                  onSuccess={captcha.setVisibleToken}
                  onExpire={() => captcha.setVisibleToken(null)}
                  onError={() => captcha.setVisibleToken(null)}
                  onTimeout={() => captcha.setVisibleToken(null)}
                  registerExecute={captcha.registerExecute}
                />

                <button
                  onClick={handleRequestOtp}
                  disabled={
                    ((mode === 'phone' && phoneAuthOn) ? !phoneReady : !isValidEmail(email))
                    || loading
                    || !captcha.canSubmit
                  }
                  className={BTN}
                  style={BTN_STYLE}
                >
                  {loading ? <Loader2 size={18} className="mx-auto animate-spin" /> : 'Получить код'}
                </button>

                {/* Passwordless magic-link — email mode only, behind the flag. Routes
                    to a dedicated step with its own MAGIC_LINK_REQUEST Turnstile action. */}
                {isMagicLinkEnabled() && (mode === 'email' || !phoneAuthOn) && (
                  <button
                    type="button"
                    onClick={goToMagicLink}
                    disabled={loading}
                    className="w-full rounded-full border border-border-rest py-3 text-sm font-medium text-text-secondary transition-colors hover:border-border-interactive hover:text-foreground/80 disabled:opacity-40"
                  >
                    Войти по ссылке на email
                  </button>
                )}

                <p className="text-center text-sm text-text-muted">
                  Вы клиент?{' '}
                  <Link href="/" className="text-text-muted underline underline-offset-2 hover:text-text-secondary">Перейти на qleex.com</Link>
                </p>
              </div>
            )}

            {/* ═══ MAGIC-LINK REQUEST ═══ */}
            {step === 'magic-link' && (
              <div className="space-y-6">
                {/* Reset the MAGIC_LINK_REQUEST-bound token: the identifier step mints
                    an EMAIL_OTP_REQUEST token, and a stale action-bound token leaks
                    across steps and would be rejected by the backend action-binding. */}
                <button onClick={() => { captcha.setVisibleToken(null); setStep('identifier') }} className="flex items-center gap-1 text-sm text-text-muted hover:text-text-secondary">
                  <ChevronLeft size={16} /> Назад
                </button>
                <div className="text-center">
                  <h2 className="font-display text-xl font-semibold text-foreground">Вход по ссылке</h2>
                  <p className="mt-1.5 text-sm text-text-muted">Пришлём ссылку для входа в один клик. Код не нужен.</p>
                </div>

                <div className={cn('flex items-center gap-2 px-4 py-3', INPUT_CLS)}>
                  <Mail size={16} className="shrink-0 text-text-muted" />
                  <input
                    type="email"
                    value={email}
                    inputMode="email"
                    autoComplete="email"
                    onChange={e => setEmail(normalizeEmail(e.target.value))}
                    onKeyDown={e => { if (e.key === 'Enter') handleRequestMagicLink() }}
                    aria-label="Email"
                    placeholder="your@email.com"
                    className="flex-1 bg-transparent text-base text-foreground placeholder:text-text-placeholder outline-none"
                    autoFocus // eslint-disable-line jsx-a11y/no-autofocus
                  />
                </div>

                {/* Own action — MAGIC_LINK_REQUEST (action-bound by the backend for Turnstile). */}
                <CaptchaWidget
                  action={TurnstileActions.MAGIC_LINK_REQUEST}
                  onSuccess={captcha.setVisibleToken}
                  onExpire={() => captcha.setVisibleToken(null)}
                  onError={() => captcha.setVisibleToken(null)}
                  onTimeout={() => captcha.setVisibleToken(null)}
                  registerExecute={captcha.registerExecute}
                />

                <button
                  onClick={handleRequestMagicLink}
                  disabled={!isValidEmail(email) || loading || !captcha.canSubmit}
                  className={BTN}
                  style={BTN_STYLE}
                >
                  {loading ? <Loader2 size={18} className="mx-auto animate-spin" /> : 'Прислать ссылку'}
                </button>
              </div>
            )}

            {/* ═══ MAGIC-LINK SENT ═══ */}
            {step === 'magic-link-sent' && (
              <div className="space-y-6">
                <button onClick={() => { captcha.setVisibleToken(null); setStep('identifier') }} className="flex items-center gap-1 text-sm text-text-muted hover:text-text-secondary">
                  <ChevronLeft size={16} /> Назад
                </button>
                <div className="flex flex-col items-center gap-4 py-4 text-center">
                  <div className="flex h-14 w-14 items-center justify-center rounded-full" style={{ background: 'color-mix(in srgb, var(--q-primary) 15%, transparent)' }}>
                    <Mail size={24} className="text-foreground/80" />
                  </div>
                  <h2 className="font-display text-xl font-semibold text-foreground">Проверьте почту</h2>
                  <p className="text-sm leading-relaxed text-text-muted">
                    Мы отправили ссылку для входа на{' '}
                    <span className="font-medium text-foreground/80">{email}</span>. Откройте письмо
                    и нажмите кнопку — ссылка одноразовая и действует ограниченное время.
                  </p>
                  <p className="text-xs text-text-muted">Не пришло? Проверьте «Спам» или запросите ссылку ещё раз.</p>
                </div>
              </div>
            )}

            {/* ═══ OTP ═══ */}
            {step === 'otp' && (
              <div className="space-y-6">
                <button onClick={handleBack} className="flex items-center gap-1 text-sm text-text-muted hover:text-text-secondary">
                  <ChevronLeft size={16} /> Назад
                </button>
                <div className="text-center">
                  <h2 className="font-display text-xl font-semibold text-foreground">Введите код</h2>
                  <p className="mt-1.5 text-sm text-text-muted">
                    Отправлен на {mode === 'phone' ? fullPhone : email}
                  </p>
                </div>

                {renderOtpFields(otpValues, otpRefs, mainOtp)}

                {loading && <div className="flex justify-center"><Loader2 size={20} className="animate-spin text-text-muted" /></div>}

                <div className="text-center">
                  {resendTimer.isActive
                    ? <p className="text-sm text-text-muted">Отправить заново через {resendTimer.remaining} сек</p>
                    : <button onClick={handleResend} className="text-sm text-text-secondary underline underline-offset-2 hover:text-foreground/80">Отправить заново</button>}
                </div>
              </div>
            )}

            {/* ═══ CONSENT (two-stage registration) ═══ */}
            {step === 'consent' && (
              <div className="space-y-5">
                <div className="text-center">
                  <h2 className="font-display text-xl font-semibold text-foreground">Почти готово</h2>
                  <p className="mt-1.5 text-sm text-text-muted">Подтвердите согласия и укажите дату рождения</p>
                </div>
                {/* The shared consent cards read the qleex --q-* scale. This used to
                    force `.dark` here and hand-redeclare eight of those tokens as
                    white-alpha, because the page itself was locked dark while --q-*
                    was not — without it the UNCHECKED cards rendered white on black.
                    The page now follows the theme, so the tokens already resolve
                    correctly and the override is unnecessary. */}
                <div className="rounded-2xl border border-border-rest bg-surface-tinted p-5">
                  <AuthConsentStep
                    legalAcceptance={legalAcceptance}
                    birthDate={birthDate}
                    loading={loading}
                    onLegalAcceptanceChange={setLegalAcceptance}
                    onBirthDateChange={setBirthDate}
                    onSubmit={submitConsent}
                    onBack={handleBack}
                  />
                </div>
              </div>
            )}

            {/* ═══ NAME ═══ */}
            {step === 'name' && (
              <div className="space-y-6">
                <div className="text-center">
                  <h2 className="font-display text-2xl font-semibold text-foreground">Как вас зовут?</h2>
                  <p className="mt-1.5 text-sm text-text-muted">Это имя увидят ваши клиенты</p>
                </div>
                <input
                  type="text"
                  value={nameValue}
                  onChange={e => setNameValue(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') handleSubmitName() }}
                  aria-label="Имя и фамилия"
                  placeholder="Имя и фамилия"
                  className={cn('w-full px-4 py-3 text-base text-foreground placeholder:text-text-placeholder outline-none focus:ring-2 focus:ring-[var(--q-primary)]/50', INPUT_CLS)}
                  autoFocus // eslint-disable-line jsx-a11y/no-autofocus
                />
                <button onClick={handleSubmitName} disabled={!nameValue.trim() || loading} className={BTN} style={BTN_STYLE}>
                  {loading ? <Loader2 size={18} className="mx-auto animate-spin" /> : 'Продолжить'}
                </button>
              </div>
            )}

            {/* ═══ EMAIL SETUP (post-registration) ═══ */}
            {step === 'email-setup' && (
              <div className="space-y-6">
                <div className="text-center">
                  <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full" style={{ background: 'color-mix(in srgb, var(--q-primary) 15%, transparent)' }}>
                    <Mail size={24} className="text-foreground/80" />
                  </div>
                  <h2 className="font-display text-xl font-semibold text-foreground">Укажите email</h2>
                  <p className="mt-1.5 text-sm text-text-muted leading-relaxed">
                    Для восстановления доступа, уведомлений<br />и подтверждения записей
                  </p>
                </div>

                <div className={cn('flex items-center gap-2 px-4 py-3', INPUT_CLS)}>
                  <Mail size={16} className="shrink-0 text-text-muted" />
                  <input
                    type="email"
                    value={setupEmail}
                    inputMode="email"
                    autoComplete="email"
                    onChange={e => setSetupEmail(normalizeEmail(e.target.value))}
                    onKeyDown={e => { if (e.key === 'Enter') handleRequestSetupEmailOtp() }}
                    aria-label="Email"
                    placeholder="your@email.com"
                    className="flex-1 bg-transparent text-base text-foreground placeholder:text-text-placeholder outline-none"
                    autoFocus // eslint-disable-line jsx-a11y/no-autofocus
                  />
                </div>

                <button onClick={handleRequestSetupEmailOtp} disabled={!isValidEmail(setupEmail) || loading} className={BTN} style={BTN_STYLE}>
                  {loading ? <Loader2 size={18} className="mx-auto animate-spin" /> : 'Подтвердить email'}
                </button>

                <button onClick={skipEmailSetup} className="w-full text-center text-sm text-text-muted hover:text-text-secondary">
                  Пропустить
                </button>

                <div className="flex items-start gap-2 rounded-xl border border-state-warning/30 bg-state-warning/10 px-3 py-2.5">
                  <AlertTriangle size={14} className="mt-0.5 shrink-0 text-state-warning" />
                  <p className="text-xs leading-relaxed text-state-warning">
                    Без email вы не сможете восстановить доступ при потере телефона
                  </p>
                </div>
              </div>
            )}

            {/* ═══ EMAIL OTP (setup confirmation) ═══ */}
            {step === 'email-otp' && (
              <div className="space-y-6">
                <button onClick={() => { setStep('email-setup'); setSetupOtpValues(['','','','','','']) }}
                  className="flex items-center gap-1 text-sm text-text-muted hover:text-text-secondary">
                  <ChevronLeft size={16} /> Назад
                </button>
                <div className="text-center">
                  <h2 className="font-display text-xl font-semibold text-foreground">Подтвердите email</h2>
                  <p className="mt-1.5 text-sm text-text-muted">Код отправлен на {setupEmail}</p>
                </div>

                {renderOtpFields(setupOtpValues, setupOtpRefs, setupOtp)}

                {loading && <div className="flex justify-center"><Loader2 size={20} className="animate-spin text-text-muted" /></div>}

                <div className="text-center">
                  {resendTimer.isActive
                    ? <p className="text-sm text-text-muted">Отправить заново через {resendTimer.remaining} сек</p>
                    : <button onClick={async () => {
                        try {
                          const captchaToken = await captcha.resolveToken()
                          await authApi.requestEmailOtp(setupEmail, captchaToken)
                          captcha.setVisibleToken(null)
                          resendTimer.start(60)
                          toast.success('Код отправлен повторно')
                        } catch (err) {
                          captcha.setVisibleToken(null)
                          toast.error(captchaErrorMessage(err) ?? extractError(err, 'Не удалось отправить'))
                        }
                      }} className="text-sm text-text-secondary underline underline-offset-2 hover:text-foreground/80">
                        Отправить заново
                      </button>}
                </div>
              </div>
            )}

            {/* ═══ ROLE CHECK ═══ */}
            {step === 'role-check' && (
              <>
                {roleResult === 'loading' && (
                  <div className="flex items-center justify-center py-8">
                    <div className="h-8 w-8 animate-spin rounded-full border-2 border-border-interactive border-t-primary" />
                  </div>
                )}
                {roleResult === 'needs-profile' && (
                  <div className="flex flex-col items-center text-center py-2 space-y-5">
                    <div className="flex h-16 w-16 items-center justify-center rounded-full" style={{ background: 'color-mix(in srgb, var(--q-primary) 15%, transparent)' }}>
                      <UserPlus size={28} className="text-foreground/80" />
                    </div>
                    <div>
                      <h2 className="font-display text-xl font-semibold text-foreground">Создайте профиль мастера</h2>
                      <p className="mt-2 text-sm text-text-muted">Пара шагов — и вас смогут находить и записываться.</p>
                    </div>
                    {/* Guided onboarding wizard (chromeless, host-rewrites to /master/onboarding). */}
                    <button onClick={() => router.replace('/onboarding')} className={BTN} style={BTN_STYLE}>Создать профиль</button>
                    <button onClick={handleLogout} className="flex items-center gap-1.5 text-sm text-text-muted hover:text-text-secondary">
                      <LogOut size={14} /> Выйти
                    </button>
                  </div>
                )}
                {roleResult === 'denied' && (
                  <div className="flex flex-col items-center text-center py-2 space-y-5">
                    <div className="flex h-16 w-16 items-center justify-center rounded-full bg-state-error/10">
                      <ShieldX size={28} className="text-state-error" />
                    </div>
                    <div>
                      <h2 className="font-display text-xl font-semibold text-foreground">Доступ запрещён</h2>
                      <p className="mt-2 text-sm text-text-muted">Ваш аккаунт не имеет прав мастера.</p>
                    </div>
                    <button onClick={handleLogout}
                      className="flex w-full items-center justify-center gap-2 rounded-full border border-border-rest py-3 text-sm font-medium text-text-secondary hover:bg-surface-tinted">
                      <LogOut size={16} /> Выйти
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
