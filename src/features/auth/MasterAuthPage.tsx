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
import { isValidEmail, makeOtpHandlers } from './utils/otpFieldHandlers'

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

// Bespoke always-dark "glass" surface palette for the staff portal. This page
// renders fixed inset-0 with its own dark gradient and does NOT participate in
// next-themes light/dark theming, so it is not a dark-parity risk. Brand hues
// map to raw tokens (violet/gold/dark); the near-black surface + white-alpha
// glass overlays have no semantic token (a dedicated dark-surface token set
// would need to live in globals.css) and are centralized here instead of being
// scattered as inline literals.
const GLASS = {
  pageBg: 'linear-gradient(180deg, #0a0a0f 0%, #020203 100%)',
  inputBg: '#0f0f14',
  hairline: 'rgba(255,255,255,0.1)',
} as const

const INPUT_STYLE = { background: GLASS.inputBg, border: `1px solid ${GLASS.hairline}` }
const BTN = 'w-full rounded-full py-3.5 text-[15px] font-bold text-white transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed'
const BTN_STYLE = { background: 'var(--raw-violet)', boxShadow: '0 4px 20px rgba(var(--raw-violet-rgb), 0.35)' }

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
            maxLength={1}
            value={val}
            onChange={e => handlers.onChange(i, e.target.value)}
            onKeyDown={e => handlers.onKeyDown(i, e)}
            autoFocus={i === 0} // eslint-disable-line jsx-a11y/no-autofocus
            className="h-14 w-11 rounded-xl text-center text-[20px] font-bold text-white outline-none transition-all focus:ring-2 focus:ring-[var(--raw-violet)]/50"
            style={INPUT_STYLE}
          />
        ))}
      </div>
    )
  }

  /* ── Render ─────────────────────────────────────────────────────── */

  return (
    <div className="fixed inset-0 overflow-y-auto" style={{ background: GLASS.pageBg }}>
      {/* Ambient glow */}
      <div className="pointer-events-none fixed left-1/2 top-0 -translate-x-1/2 h-[600px] w-[800px] opacity-[0.07]"
        style={{ background: 'radial-gradient(ellipse at center, var(--raw-violet) 0%, transparent 70%)', filter: 'blur(80px)' }} />
      <div className="pointer-events-none fixed right-0 top-0 h-[300px] w-[400px] opacity-[0.04]"
        style={{ background: 'radial-gradient(ellipse at top right, var(--raw-gold) 0%, transparent 70%)', filter: 'blur(60px)' }} />

      <div className="relative flex min-h-full items-center justify-center px-5 py-12">
        <div className="w-full max-w-[420px]">
          <div className="rounded-2xl p-8" style={{
            background: 'rgba(255,255,255,0.03)',
            border: '1px solid rgba(255,255,255,0.08)',
            boxShadow: '0 8px 40px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.04)',
          }}>

            {/* ═══ IDENTIFIER — phone/email ═══ */}
            {step === 'identifier' && (
              <div className="space-y-6">
                {/* Logo — wordmark + Master pill UNDER it (matches Admin layout) */}
                <div className="text-center">
                  <span className="font-display block text-[30px] font-bold text-white">Qleex</span>
                  <div className="mt-2">
                    <span className="inline-block rounded-md px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider"
                      style={{ background: 'linear-gradient(135deg, var(--raw-gold) 0%, #F0D78C 100%)', color: 'var(--raw-dark)' }}>Master</span>
                  </div>
                  <p className="mt-2 text-[14px] text-white/40">Портал для мастеров красоты</p>
                </div>

                {/* Mode tabs — hidden when phone-auth is off (email-only UX) */}
                {phoneAuthOn && (
                  <div className="flex rounded-xl p-1" style={{ background: 'rgba(255,255,255,0.06)' }}>
                    {([
                      { key: 'phone' as Mode, icon: Phone, label: 'Телефон' },
                      { key: 'email' as Mode, icon: Mail, label: 'Email' },
                    ]).map(tab => (
                      <button
                        key={tab.key}
                        onClick={() => setMode(tab.key)}
                        className={cn(
                          'flex flex-1 items-center justify-center gap-2 rounded-lg py-2.5 text-[13px] font-semibold transition-all',
                          mode === tab.key
                            ? 'bg-white/10 text-white shadow-sm'
                            : 'text-white/35 hover:text-white/50',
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
                    <label className="mb-2 block text-[13px] font-medium text-white/50">Номер телефона</label>
                    <PhoneInput
                      onChange={setFullPhone}
                      onReady={setPhoneReady}
                      onSubmit={handleRequestOtp}
                      autoFocus // eslint-disable-line jsx-a11y/no-autofocus
                      variant="dark"
                    />
                  </div>
                )}

                {/* Email input — also rendered when phone-auth is off (default mode) */}
                {(mode === 'email' || !phoneAuthOn) && (
                  <div>
                    {/* eslint-disable-next-line jsx-a11y/label-has-for, jsx-a11y/label-has-associated-control */}
                    <label className="mb-2 block text-[13px] font-medium text-white/50">Email</label>
                    <div className="flex items-center gap-2 rounded-xl px-4 py-3" style={INPUT_STYLE}>
                      <Mail size={16} className="shrink-0 text-white/30" />
                      <input
                        type="email"
                        value={email}
                        onChange={e => setEmail(e.target.value)}
                        aria-label="Email"
                        placeholder="your@email.com"
                        className="flex-1 bg-transparent text-[15px] text-white placeholder:text-white/20 outline-none"
                        autoFocus // eslint-disable-line jsx-a11y/no-autofocus
                        onKeyDown={e => { if (e.key === 'Enter') handleRequestOtp() }}
                      />
                    </div>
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
                    className="w-full rounded-full border border-white/10 py-3 text-[14px] font-medium text-white/55 transition-colors hover:border-white/20 hover:text-white/75 disabled:opacity-40"
                  >
                    Войти по ссылке на email
                  </button>
                )}

                <p className="text-center text-[13px] text-white/25">
                  Вы клиент?{' '}
                  <Link href="/" className="text-white/40 underline underline-offset-2 hover:text-white/60">Перейти на qleex.com</Link>
                </p>
              </div>
            )}

            {/* ═══ MAGIC-LINK REQUEST ═══ */}
            {step === 'magic-link' && (
              <div className="space-y-6">
                {/* Reset the MAGIC_LINK_REQUEST-bound token: the identifier step mints
                    an EMAIL_OTP_REQUEST token, and a stale action-bound token leaks
                    across steps and would be rejected by the backend action-binding. */}
                <button onClick={() => { captcha.setVisibleToken(null); setStep('identifier') }} className="flex items-center gap-1 text-[13px] text-white/40 hover:text-white/60">
                  <ChevronLeft size={16} /> Назад
                </button>
                <div className="text-center">
                  <h2 className="font-display text-[20px] font-semibold text-white">Вход по ссылке</h2>
                  <p className="mt-1.5 text-[14px] text-white/40">Пришлём ссылку для входа в один клик. Код не нужен.</p>
                </div>

                <div className="flex items-center gap-2 rounded-xl px-4 py-3" style={INPUT_STYLE}>
                  <Mail size={16} className="shrink-0 text-white/30" />
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') handleRequestMagicLink() }}
                    aria-label="Email"
                    placeholder="your@email.com"
                    className="flex-1 bg-transparent text-[15px] text-white placeholder:text-white/20 outline-none"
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
                <button onClick={() => { captcha.setVisibleToken(null); setStep('identifier') }} className="flex items-center gap-1 text-[13px] text-white/40 hover:text-white/60">
                  <ChevronLeft size={16} /> Назад
                </button>
                <div className="flex flex-col items-center gap-4 py-4 text-center">
                  <div className="flex h-14 w-14 items-center justify-center rounded-full" style={{ background: 'rgba(var(--raw-violet-rgb), 0.15)' }}>
                    <Mail size={24} className="text-white/70" />
                  </div>
                  <h2 className="font-display text-[20px] font-semibold text-white">Проверьте почту</h2>
                  <p className="text-[14px] leading-relaxed text-white/40">
                    Мы отправили ссылку для входа на{' '}
                    <span className="font-medium text-white/70">{email}</span>. Откройте письмо
                    и нажмите кнопку — ссылка одноразовая и действует ограниченное время.
                  </p>
                  <p className="text-[12px] text-white/25">Не пришло? Проверьте «Спам» или запросите ссылку ещё раз.</p>
                </div>
              </div>
            )}

            {/* ═══ OTP ═══ */}
            {step === 'otp' && (
              <div className="space-y-6">
                <button onClick={handleBack} className="flex items-center gap-1 text-[13px] text-white/40 hover:text-white/60">
                  <ChevronLeft size={16} /> Назад
                </button>
                <div className="text-center">
                  <h2 className="font-display text-[20px] font-semibold text-white">Введите код</h2>
                  <p className="mt-1.5 text-[14px] text-white/40">
                    Отправлен на {mode === 'phone' ? fullPhone : email}
                  </p>
                </div>

                {renderOtpFields(otpValues, otpRefs, mainOtp)}

                {loading && <div className="flex justify-center"><Loader2 size={20} className="animate-spin text-white/40" /></div>}

                <div className="text-center">
                  {resendTimer.isActive
                    ? <p className="text-[13px] text-white/30">Отправить заново через {resendTimer.remaining} сек</p>
                    : <button onClick={handleResend} className="text-[13px] text-white/50 underline underline-offset-2 hover:text-white/70">Отправить заново</button>}
                </div>
              </div>
            )}

            {/* ═══ CONSENT (two-stage registration) ═══ */}
            {step === 'consent' && (
              <div className="space-y-5">
                <div className="text-center">
                  <h2 className="font-display text-[20px] font-semibold text-white">Почти готово</h2>
                  <p className="mt-1.5 text-[14px] text-white/40">Подтвердите согласия и укажите дату рождения</p>
                </div>
                {/* Master theme. `.dark` flips the shadcn vars (foreground, primary,
                    border…), but the shared consent cards use the qleex `--q-surface-*`
                    / `--q-border-*` / `--q-text-*` tokens which `.dark` does NOT
                    override — so we set those to dark-glass values here too, otherwise
                    the UNCHECKED cards + inputs render white on the dark page. */}
                <div
                  className="dark rounded-2xl p-5"
                  style={{
                    background: 'rgba(255,255,255,0.03)',
                    border: '1px solid rgba(255,255,255,0.08)',
                    '--background': 'rgba(255,255,255,0.05)',
                    '--foreground': 'oklch(0.97 0 0)',
                    '--q-surface-base': 'rgba(255,255,255,0.05)',
                    '--q-surface-tinted': 'rgba(255,255,255,0.09)',
                    '--q-border-rest': 'rgba(255,255,255,0.14)',
                    '--q-border-interactive': 'rgba(255,255,255,0.28)',
                    '--q-text-secondary': 'rgba(255,255,255,0.6)',
                    '--q-text-placeholder': 'rgba(255,255,255,0.4)',
                    // Footer disclosure / status text use text-text-muted and the
                    // checkbox focus ring uses ring-border-focus — override both for
                    // the dark glass so they aren't low-contrast grey / an invisible
                    // light-theme focus ring.
                    '--q-text-muted': 'rgba(255,255,255,0.5)',
                    '--q-border-focus': 'rgba(255,255,255,0.55)',
                  } as React.CSSProperties}
                >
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
                  <h2 className="font-display text-[22px] font-semibold text-white">Как вас зовут?</h2>
                  <p className="mt-1.5 text-[14px] text-white/40">Это имя увидят ваши клиенты</p>
                </div>
                <input
                  type="text"
                  value={nameValue}
                  onChange={e => setNameValue(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') handleSubmitName() }}
                  aria-label="Имя и фамилия"
                  placeholder="Имя и фамилия"
                  className="w-full rounded-xl px-4 py-3 text-[15px] text-white placeholder:text-white/25 outline-none focus:ring-2 focus:ring-[var(--raw-violet)]/50"
                  style={INPUT_STYLE}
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
                  <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full" style={{ background: 'rgba(var(--raw-violet-rgb), 0.15)' }}>
                    <Mail size={24} className="text-white/70" />
                  </div>
                  <h2 className="font-display text-[20px] font-semibold text-white">Укажите email</h2>
                  <p className="mt-1.5 text-[14px] text-white/40 leading-relaxed">
                    Для восстановления доступа, уведомлений<br />и подтверждения записей
                  </p>
                </div>

                <div className="flex items-center gap-2 rounded-xl px-4 py-3" style={INPUT_STYLE}>
                  <Mail size={16} className="shrink-0 text-white/30" />
                  <input
                    type="email"
                    value={setupEmail}
                    onChange={e => setSetupEmail(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') handleRequestSetupEmailOtp() }}
                    aria-label="Email"
                    placeholder="your@email.com"
                    className="flex-1 bg-transparent text-[15px] text-white placeholder:text-white/20 outline-none"
                    autoFocus // eslint-disable-line jsx-a11y/no-autofocus
                  />
                </div>

                <button onClick={handleRequestSetupEmailOtp} disabled={!isValidEmail(setupEmail) || loading} className={BTN} style={BTN_STYLE}>
                  {loading ? <Loader2 size={18} className="mx-auto animate-spin" /> : 'Подтвердить email'}
                </button>

                <button onClick={skipEmailSetup} className="w-full text-center text-[13px] text-white/30 hover:text-white/50">
                  Пропустить
                </button>

                <div className="flex items-start gap-2 rounded-xl px-3 py-2.5" style={{ background: 'rgba(251, 191, 36, 0.08)', border: '1px solid rgba(251, 191, 36, 0.15)' }}>
                  <AlertTriangle size={14} className="mt-0.5 shrink-0 text-amber-400/70" />
                  <p className="text-[12px] leading-relaxed text-amber-200/50">
                    Без email вы не сможете восстановить доступ при потере телефона
                  </p>
                </div>
              </div>
            )}

            {/* ═══ EMAIL OTP (setup confirmation) ═══ */}
            {step === 'email-otp' && (
              <div className="space-y-6">
                <button onClick={() => { setStep('email-setup'); setSetupOtpValues(['','','','','','']) }}
                  className="flex items-center gap-1 text-[13px] text-white/40 hover:text-white/60">
                  <ChevronLeft size={16} /> Назад
                </button>
                <div className="text-center">
                  <h2 className="font-display text-[20px] font-semibold text-white">Подтвердите email</h2>
                  <p className="mt-1.5 text-[14px] text-white/40">Код отправлен на {setupEmail}</p>
                </div>

                {renderOtpFields(setupOtpValues, setupOtpRefs, setupOtp)}

                {loading && <div className="flex justify-center"><Loader2 size={20} className="animate-spin text-white/40" /></div>}

                <div className="text-center">
                  {resendTimer.isActive
                    ? <p className="text-[13px] text-white/30">Отправить заново через {resendTimer.remaining} сек</p>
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
                      }} className="text-[13px] text-white/50 underline underline-offset-2 hover:text-white/70">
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
                    <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-white/60" />
                  </div>
                )}
                {roleResult === 'needs-profile' && (
                  <div className="flex flex-col items-center text-center py-2 space-y-5">
                    <div className="flex h-16 w-16 items-center justify-center rounded-full" style={{ background: 'rgba(var(--raw-violet-rgb), 0.15)' }}>
                      <UserPlus size={28} className="text-white/70" />
                    </div>
                    <div>
                      <h2 className="font-display text-[18px] font-semibold text-white">Создайте профиль мастера</h2>
                      <p className="mt-2 text-[14px] text-white/40">Пара шагов — и вас смогут находить и записываться.</p>
                    </div>
                    {/* Guided onboarding wizard (chromeless, host-rewrites to /master/onboarding). */}
                    <button onClick={() => router.replace('/onboarding')} className={BTN} style={BTN_STYLE}>Создать профиль</button>
                    <button onClick={handleLogout} className="flex items-center gap-1.5 text-[13px] text-white/30 hover:text-white/50">
                      <LogOut size={14} /> Выйти
                    </button>
                  </div>
                )}
                {roleResult === 'denied' && (
                  <div className="flex flex-col items-center text-center py-2 space-y-5">
                    <div className="flex h-16 w-16 items-center justify-center rounded-full bg-red-500/10">
                      <ShieldX size={28} className="text-red-400" />
                    </div>
                    <div>
                      <h2 className="font-display text-[18px] font-semibold text-white">Доступ запрещён</h2>
                      <p className="mt-2 text-[14px] text-white/40">Ваш аккаунт не имеет прав мастера.</p>
                    </div>
                    <button onClick={handleLogout}
                      className="flex w-full items-center justify-center gap-2 rounded-full border border-white/10 py-3 text-[14px] font-medium text-white/60 hover:bg-white/5">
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
