'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { authApi } from '@/lib/api'
import { extractErrorCode } from '@/lib/api-error'
import type { RegistrationData } from '@/lib/api/auth'
import { consentApi } from '@/lib/consent-api'
import type { AccountContext } from '@/lib/account-context'
import { useAuthStore } from '@/stores/auth'
import { createSession } from '@/lib/auth-session'
import { isAdult } from '@/lib/age'
import { track } from '@/lib/analytics'
import { isPhoneAuthEnabled, isStubClaimEnabled } from '@/lib/features'
import type { ClaimableStub } from '@/types/api'
import { isCaptchaEnabled, getCaptchaProvider, captchaErrorMessage } from '@/lib/captcha'
import { normalizeEmail, isValidEmail } from '@/lib/email'
import { extractError } from '@/app/auth/utils'
import {
  initialLegalAcceptanceState,
  type LegalAcceptanceState,
} from '@/components/auth/LegalAcceptanceCheckboxes'
import {
  initialDemographicsState,
  type DemographicsState,
} from '@/components/auth/DemographicsStep'

// ── Types ──────────────────────────────────────────────────────────────────

export type AuthStep = 'identifier' | 'otp' | 'telegram-otp' | 'claim-stub' | 'consent' | 'name' | 'magic-link' | 'magic-link-sent'
export type AuthMode = 'phone' | 'email'

// Normalise BEFORE validating: a mobile keyboard suggestion appends a trailing
// space and an in-app-browser paste can carry a NBSP / zero-width char, which
// z.string().email() rejects on an address that looks perfect to the user.
// The transformed value is what submitEmail/submitMagicLink send. See lib/email.
const emailSchema = z.object({
  email: z
    .string()
    .transform(normalizeEmail)
    .refine(isValidEmail, 'Похоже, адрес введён неверно'),
})
const otpSchema = z.object({ code: z.string().length(6, 'Код из 6 цифр') })
type EmailForm = z.infer<typeof emailSchema>
type OtpForm = z.infer<typeof otpSchema>

export interface UseAuthFlowOptions {
  registrationContext?: AccountContext
  onComplete?: () => void
}

export interface AuthFlow {
  // State
  step: AuthStep
  mode: AuthMode
  identifier: string
  loading: boolean
  nameValue: string
  telegramLoading: boolean
  turnstileToken: string | null
  canSubmitOtp: boolean
  phone: string | null
  phoneReady: boolean
  /** T2.4 — set when phone-OTP verify returned a claimable off-platform record (drives the «Вы [имя]?» step). */
  claimableStub: ClaimableStub | null
  legalAcceptance: LegalAcceptanceState
  demographics: DemographicsState

  // Forms
  emailForm: ReturnType<typeof useForm<EmailForm>>
  otpForm: ReturnType<typeof useForm<OtpForm>>

  // Actions
  switchMode: (m: AuthMode) => void
  submitPhone: () => Promise<void>
  submitEmail: (data: EmailForm) => Promise<void>
  /** Enter the dedicated magic-link request step (its own Turnstile action). */
  goToMagicLink: () => void
  /** Request a magic-link email; on success advances to the 'magic-link-sent' step. */
  submitMagicLink: (data: EmailForm) => Promise<void>
  /** Leave the magic-link / sent steps back to the identifier step. */
  handleMagicLinkBack: () => void
  /**
   * Consume a magic-link token (on the /auth/magic landing). Resolves into the
   * same outcomes as submitOtp: authenticated → completeAuth, new user →
   * 'name', or registration_pending → 'consent'. **Rethrows** on an invalid/
   * expired/used token so the landing can show its error UI.
   */
  verifyMagicLinkToken: (token: string) => Promise<void>
  submitOtp: (data: OtpForm) => Promise<void>
  submitTelegramOtp: (data: OtpForm) => Promise<void>
  /** Re-request the OTP for the current identifier (phone/email) without leaving the otp step. */
  resendOtp: () => Promise<void>
  /** Re-request the magic-link email for the current identifier without leaving the sent step. */
  resendMagicLink: () => Promise<void>
  /** T2.4 — record the «Вы [имя]?» answer and advance to consent. */
  confirmClaim: (claim: boolean) => void
  submitConsent: () => Promise<void>
  submitName: () => Promise<void>
  startTelegramLogin: () => Promise<void>
  handleOtpBack: () => void
  handleConsentBack: () => void
  setPhone: (phone: string | null) => void
  setPhoneReady: (ready: boolean) => void
  setNameValue: (name: string) => void
  setTurnstileToken: (token: string | null) => void
  /** Invisible-captcha bridge: the widget registers its execute() (or null on unmount). */
  registerCaptchaExecute: (fn: (() => Promise<string>) | null) => void
  setLegalAcceptance: (next: LegalAcceptanceState) => void
  setDemographics: (next: DemographicsState) => void
  /**
   * Slim consent step (2026-05-24) — sets birthDate on demographics and
   * derives birthDateValid via the shared [isAdult] util. Single setter
   * keeps the consent step from importing date-fns + age helpers itself
   * (which would split the source-of-truth).
   */
  setBirthDate: (birthDate: string | null) => void

  // Reset
  reset: () => void
}

export function useAuthFlow(options: UseAuthFlowOptions = {}): AuthFlow {
  const { registrationContext = 'CLIENT', onComplete } = options

  // Default mode tracks the flag — when phone-auth is OFF the email path is the
  // only visible one. mode is not persisted (zustand auth store partialize-s
  // only `user`), so a single source-of-truth initial value is enough here.
  const initialMode: AuthMode = isPhoneAuthEnabled() ? 'phone' : 'email'

  const [step, setStep] = useState<AuthStep>('identifier')
  const [mode, setMode] = useState<AuthMode>(initialMode)
  const [identifier, setIdentifier] = useState('')
  const [loading, setLoading] = useState(false)
  const [nameValue, setNameValue] = useState('')
  const [telegramSession, setTelegramSession] = useState('')
  const [telegramLoading, setTelegramLoading] = useState(false)
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null)
  const [phone, setPhone] = useState<string | null>(null)
  const [phoneReady, setPhoneReady] = useState(false)
  // T2.4 — claimable off-platform record matched at phone-verify (drives the «Вы [имя]?» step), and the
  // user's Yes/No answer carried to /registration/complete. Held in React state only (like pendingToken).
  const [claimableStub, setClaimableStub] = useState<ClaimableStub | null>(null)
  const [claimDecision, setClaimDecision] = useState(false)
  const [legalAcceptance, setLegalAcceptance] = useState<LegalAcceptanceState>(
    initialLegalAcceptanceState,
  )
  const [demographics, setDemographics] = useState<DemographicsState>(
    initialDemographicsState,
  )
  // Pending-registration token returned by /verify when split-consent flag is
  // ON and the user is new. Held in React state only (NOT localStorage) — see
  // plan AD-9: on reload, user re-requests OTP which invalidates the old
  // pending and issues a fresh one (backend invalidate-on-reissue).
  const [pendingToken, setPendingToken] = useState<string | null>(null)
  const consentSubmittingRef = useRef(false)
  // Guards OTP / magic-link REQUEST handlers against a double-tap landing a
  // second captcha execute() before the button's `loading` disable renders —
  // the superseded first execute would otherwise surface a false error toast.
  const requestSubmittingRef = useRef(false)

  // Provider-agnostic: gated on whichever captcha is active (Yandex / Turnstile /
  // none) via NEXT_PUBLIC_CAPTCHA_PROVIDER — see @/lib/captcha. `turnstileToken`
  // holds the visible-provider (Turnstile) token (name kept for plumbing continuity).
  const turnstileRequired = isCaptchaEnabled()
  // Yandex runs INVISIBLE: there's no token until submit (execute()-at-submit),
  // so the button must NOT be gated on a token — it's always submittable and the
  // captcha runs inside the submit handler. Turnstile stays visible/token-gated.
  const captchaInvisible = turnstileRequired && getCaptchaProvider() === 'yandex'
  const canSubmitOtp = !turnstileRequired || captchaInvisible || Boolean(turnstileToken)

  // Invisible-captcha bridge: the YandexCaptchaWidget registers its execute() here
  // (and null on unmount). Submit handlers await it to mint a fresh single-use
  // token exactly when needed — see resolveCaptchaToken.
  const captchaExecuteRef = useRef<(() => Promise<string>) | null>(null)
  const registerCaptchaExecute = useCallback((fn: (() => Promise<string>) | null) => {
    captchaExecuteRef.current = fn
  }, [])

  /**
   * Produce the captcha token to send with an OTP / magic-link request:
   *  - no captcha → null
   *  - invisible (Yandex) → trigger execute() now and await the fresh token
   *    (rejects if the user dismisses the challenge / network fails)
   *  - visible (Turnstile) → the already-solved token from state
   */
  const resolveCaptchaToken = useCallback(async (): Promise<string | null> => {
    if (!turnstileRequired) return null
    if (captchaInvisible) {
      const exec = captchaExecuteRef.current
      if (!exec) throw new Error('CAPTCHA_NOT_READY')
      return await exec()
    }
    return turnstileToken
  }, [turnstileRequired, captchaInvisible, turnstileToken])

  /**
   * Build a registration payload for verify endpoints. Backend gates this
   * on the user-creation branch only; returning users have it ignored.
   * Sent unconditionally so the gate has data to validate against.
   */
  function buildRegistrationData(): RegistrationData {
    return {
      acceptances: legalAcceptance.acceptances,
      ageDeclared: legalAcceptance.ageDeclared,
      gender: demographics.gender,
      birthDate: demographics.birthDate,
    }
  }

  const submittedRef = useRef(false)

  const { setTokens, setUser } = useAuthStore()

  // ── Forms ──────────────────────────────────────────────────────────────

  const emailForm = useForm<EmailForm>({ resolver: zodResolver(emailSchema) })
  const otpForm = useForm<OtpForm>({ resolver: zodResolver(otpSchema) })
  const otpValue = otpForm.watch('code')

  // ── Mode switching ─────────────────────────────────────────────────────

  function switchMode(m: AuthMode) {
    // Defense-in-depth: UI hides the phone tab when the flag is off, but any
    // residual call site (deep-link, programmatic) must not be able to flip
    // mode back to 'phone'.
    if (m === 'phone' && !isPhoneAuthEnabled()) return
    setMode(m)
    setPhone(null)
    setPhoneReady(false)
    emailForm.reset()
    track('auth_mode_switch', { mode: m })
  }

  // ── Completion helper ──────────────────────────────────────────────────

  const completeAuth = useCallback(() => {
    onComplete?.()
  }, [onComplete])

  // ── Mutations ──────────────────────────────────────────────────────────

  async function submitPhone() {
    // Defense-in-depth: phone tab is hidden + switchMode('phone') is a no-op
    // when the flag is off, so submitPhone is unreachable from the UI. Guard
    // here as well — never call a 404-gated endpoint behind a stale handler.
    if (!isPhoneAuthEnabled()) return
    if (!phone || !phoneReady) return
    if (requestSubmittingRef.current) return
    requestSubmittingRef.current = true
    setLoading(true)
    try {
      const captchaToken = await resolveCaptchaToken()
      await authApi.requestPhoneOtp(phone, captchaToken)
      setIdentifier(phone)
      submittedRef.current = false
      setStep('otp')
      toast.success('Код отправлен')
      track('otp_requested', { mode: 'phone' })
    } catch (err) {
      toast.error(captchaErrorMessage(err) ?? extractError(err, 'Не удалось отправить код'))
    } finally {
      setLoading(false)
      requestSubmittingRef.current = false
    }
  }

  async function submitEmail({ email }: EmailForm) {
    if (requestSubmittingRef.current) return
    requestSubmittingRef.current = true
    setLoading(true)
    try {
      const captchaToken = await resolveCaptchaToken()
      await authApi.requestEmailOtp(email, captchaToken)
      setIdentifier(email)
      submittedRef.current = false
      setStep('otp')
      toast.success('Код отправлен')
      track('otp_requested', { mode: 'email' })
    } catch (err) {
      toast.error(captchaErrorMessage(err) ?? extractError(err, 'Не удалось отправить код'))
    } finally {
      setLoading(false)
      requestSubmittingRef.current = false
    }
  }

  function goToMagicLink() {
    // Reset any OTP-action Turnstile token — the magic-link step re-mints one
    // bound to MAGIC_LINK_REQUEST (action-binding; the OTP token won't verify).
    setTurnstileToken(null)
    setStep('magic-link')
  }

  function handleMagicLinkBack() {
    setTurnstileToken(null)
    setStep('identifier')
  }

  async function submitMagicLink({ email }: EmailForm) {
    if (requestSubmittingRef.current) return
    requestSubmittingRef.current = true
    setLoading(true)
    try {
      const captchaToken = await resolveCaptchaToken()
      await authApi.requestMagicLink(email, captchaToken)
      setIdentifier(email)
      setStep('magic-link-sent')
      track('magic_link_requested', { mode: 'email' })
    } catch (err) {
      toast.error(captchaErrorMessage(err) ?? extractError(err, 'Не удалось отправить ссылку'))
    } finally {
      setLoading(false)
      requestSubmittingRef.current = false
    }
  }

  async function verifyMagicLinkToken(token: string) {
    setLoading(true)
    try {
      // Two-stage registration is the only signup flow — verify carries no
      // registrationData; backend either authenticates (existing) or issues a
      // pending-registration token (new). Mirrors submitOtp.
      const res = await authApi.verifyMagicLink(token)
      const tokens = res.data.data
      if (!tokens) throw new Error('Auth response missing tokens')

      if (tokens.result === 'registration_pending' && tokens.pendingRegistration) {
        setPendingToken(tokens.pendingRegistration.pendingToken)
        track('auth_consent_step_shown', { mode: 'magic-link' })
        setStep('consent')
        return
      }

      await createSession(tokens.refreshToken)
      setTokens(tokens.accessToken, tokens.refreshToken)
      track('auth_success', { mode: 'magic-link' })

      if (tokens.newUser) {
        // newUser=true is only reachable when the backend took the NewCreated
        // branch, which requires a validated legal-acceptance bundle — so consent
        // is ALREADY recorded server-side and we only need the name. Magic-link
        // verify sends no registrationData, so in practice this is unreachable
        // (new users always come back as registration_pending → consent above);
        // it stays as the correct fallback if registrationData is ever bundled.
        setStep('name')
      } else {
        const meRes = await authApi.whoami()
        const me = meRes.data.data
        if (!me) throw new Error('Whoami response missing user')
        setUser(me)
        completeAuth()
      }
    } catch (err) {
      track('auth_failed', { mode: 'magic-link' })
      // Rethrow so the landing page renders the "link expired" UI. (Unlike the
      // sheet flows, there's no inline form to toast against here.)
      throw err
    } finally {
      setLoading(false)
    }
  }

  async function submitOtp({ code }: OtpForm) {
    setLoading(true)
    try {
      // Two-stage registration is the only flow: verify NEVER carries
      // `registrationData`. Backend either authenticates immediately
      // (existing user) or issues a pending-registration token (new user).
      // The consent step POSTs the legal bundle to
      // /auth/registration/complete to finalise — see submitConsent.
      // Same defense-in-depth pattern as submitPhone — phone branch must be
      // both selected AND flag-on. With flag off `mode` cannot become 'phone'
      // (switchMode is a no-op, initial mode coerced to email), so the email
      // path is reached even if a future call site forgets to honour the flag.
      const usePhone = mode === 'phone' && isPhoneAuthEnabled()
      const res = usePhone
        ? await authApi.verifyPhoneOtp(identifier, code, registrationContext)
        : await authApi.verifyEmailOtp(identifier, code, registrationContext)
      const tokens = res.data.data
      if (!tokens) throw new Error('Auth response missing tokens')

      // New user → pending-registration handoff.
      if (tokens.result === 'registration_pending' && tokens.pendingRegistration) {
        setPendingToken(tokens.pendingRegistration.pendingToken)
        // T2.4 — if this verified number matches an off-platform record a master logged, show the
        // «Вы [имя]?» plate FIRST (phone path + flag on), then continue into consent. The user proved
        // possession of the number via the OTP just verified, so the preview describes their own data.
        if (usePhone && isStubClaimEnabled() && tokens.claimableStub) {
          setClaimableStub(tokens.claimableStub)
          setClaimDecision(false)
          track('auth_claim_step_shown', { mode })
          setStep('claim-stub')
          return
        }
        track('auth_consent_step_shown', { mode })
        setStep('consent')
        return
      }

      // Existing-user authenticated path.
      await createSession(tokens.refreshToken)
      setTokens(tokens.accessToken, tokens.refreshToken)
      track('auth_success', { mode })

      if (tokens.newUser) {
        setStep('name')
      } else {
        const meRes = await authApi.whoami()
        const me = meRes.data.data
        if (!me) throw new Error('Whoami response missing user')
        setUser(me)
        completeAuth()
      }
      // Marketing opt-in is ONLY collected on the consent step (new users)
      // and ships in the /complete body — no fire-and-forget POST here.
      // For returning users the marketing-checkbox isn't shown at all.
    } catch (err) {
      submittedRef.current = false
      // Allow the user to retry the same OTP code they just typed if the
      // submit genuinely failed (e.g. transient network / real wrong code).
      // The effect-replay guard is meant to suppress duplicate submits of an
      // ALREADY-VERIFIED code, not legitimate retries.
      lastSubmittedOtpRef.current = ''
      toast.error(extractError(err, 'Неверный код'))
      track('auth_failed', { mode })
    } finally {
      setLoading(false)
    }
  }

  /**
   * T2.4 — record the «Вы [имя]?» answer and advance to consent. «Да» (claim=true) folds the
   * off-platform bookings into the new account on /complete; «Нет» transfers nothing. Both answers
   * continue into the normal consent → name flow so the user enters their own data either way.
   */
  function confirmClaim(claim: boolean) {
    setClaimDecision(claim)
    track('auth_claim_decision', { mode, claim })
    setStep('consent')
  }

  /**
   * Stage 2 of the two-stage registration flow. Called from `AuthConsentStep`
   * after the user ticks the 4 mandatory checkboxes (+ optional marketing).
   *
   * Sends pendingToken + regData + marketingOptIn to `/auth/registration/complete`
   * in one POST — marketing decision lands in the same DB transaction as user
   * creation (plan AD-8).
   *
   * Replay guard: `consentSubmittingRef` prevents double-click while in-flight.
   *
   * Lockout-on-reload (plan AD-9): if the backend returns
   * `REGISTRATION_PENDING_INVALID` or `_EXPIRED` (e.g., 10-min TTL exceeded,
   * old token re-used), reset pendingToken and bounce back to identifier so
   * the user re-requests an OTP (which invalidates the old pending and issues
   * a fresh one server-side).
   */
  async function submitConsent() {
    if (consentSubmittingRef.current) return
    if (!pendingToken) {
      toast.error('Сессия регистрации потеряна. Начните вход заново.')
      setStep('identifier')
      return
    }
    if (!legalAcceptance.ready) {
      toast.error('Подтвердите все обязательные согласия.')
      return
    }
    consentSubmittingRef.current = true
    setLoading(true)
    try {
      const regData = buildRegistrationData()
      const res = await authApi.completeRegistration(
        pendingToken,
        regData,
        legalAcceptance.marketingOptIn,
        claimDecision, // T2.4 — «Да, это я» → claim the off-platform bookings on this number
      )
      const tokens = res.data.data
      if (!tokens || !tokens.accessToken || !tokens.refreshToken) {
        throw new Error('Auth response missing tokens')
      }
      await createSession(tokens.refreshToken)
      setTokens(tokens.accessToken, tokens.refreshToken)
      setPendingToken(null)
      // T2.4 — claimed bookings were merged server-side; they surface on the first /bookings fetch
      // after signup (a brand-new account has no cached bookings query to go stale), so no explicit
      // cache invalidation is needed here.
      track('auth_success', { mode, via: 'consent' })
      // Server-driven next step — default to 'name' for new users.
      setStep(tokens.next === 'home' ? 'identifier' : 'name')
      if (tokens.next === 'home') completeAuth()
    } catch (err) {
      const message = extractError(err, 'Не удалось завершить регистрацию')
      toast.error(message)
      track('auth_failed', { mode, via: 'consent' })
      // Backend signals stale pending → kick user back to identifier so they
      // can re-request OTP and get a fresh pending.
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

  function handleConsentBack() {
    // Drop the pending token (it can't be reused — single-use) and return to
    // identifier. User will re-request a fresh OTP if they want to continue.
    setPendingToken(null)
    setStep('identifier')
  }

  async function submitName() {
    const trimmed = nameValue.trim()
    if (!trimmed) return
    if (trimmed.length > 100) { toast.error('Имя слишком длинное (макс. 100 символов)'); return }
    if (!demographics.birthDateValid) {
      toast.error('Сервис доступен с 18 лет.')
      return
    }
    setLoading(true)
    try {
      // gender + birthDate are sent on the name step (post-OTP). Backend's
      // PUT /app/me ignores `null` and writes only set values, so returning
      // users who reach this step also get their NOT_SPECIFIED default
      // confirmed without overwriting earlier preferences.
      const res = await authApi.updateMe({
        name: trimmed,
        gender: demographics.gender,
        birthDate: demographics.birthDate ?? undefined,
      })
      // Guard the non-null cast: a 2xx envelope with absent data would install a
      // userless-but-authenticated shell. Throw → handled by the catch (toast +
      // stay on the name step) rather than committing a broken session.
      const me = res.data.data
      if (!me) throw new Error('whoami returned empty data')
      setUser(me)
      completeAuth()
    } catch (err) {
      toast.error(extractError(err, 'Не удалось сохранить имя'))
    } finally {
      setLoading(false)
    }
  }

  async function startTelegramLogin() {
    // Telegram intent doesn't carry registrationData (the deeplink step
    // doesn't create a user); the verify call later does (submitTelegramOtp).
    //
    // Login flow: user must stay on qleex.com to enter the OTP code that
    // the bot sends them, so same-tab redirect would break the auth-sheet
    // flow. Open the bot in a new tab via plain window.open. Browser may
    // popup-block on aggressive configurations (Safari, Brave) — silent
    // fail there is acceptable; the auth-sheet UI explains "we opened
    // Telegram in a new tab, get the code from the bot". Pre-issuing the
    // intent (so we can render a real <a href> click) is a planned UX
    // improvement that requires auth-sheet restructure.
    setTelegramLoading(true)
    try {
      const res = await authApi.telegramIntent(registrationContext)
      const data = res.data.data!
      setTelegramSession(data.sessionToken)
      const deepLink = data.deepLink
      if (typeof deepLink !== 'string' || !deepLink.startsWith('https://t.me/')) {
        throw new Error('Invalid deep link')
      }
      // Iter-7 review MEDIUM-2 — Safari + Brave silently block window.open
      // after an async fetch (we're past the user-gesture window). Without
      // a fallback the user clicks "Войти через Telegram", sees nothing
      // open, and is shown the OTP input waiting for a code that never
      // came. Surface the link in the toast so the user can open manually.
      const win = window.open(deepLink, '_blank', 'noopener,noreferrer')
      if (win === null) {
        toast.info('Откройте Telegram-бот по ссылке', {
          description: deepLink,
          duration: 30_000,
          action: { label: 'Открыть', onClick: () => { window.location.href = deepLink } },
        })
      }
      submittedRef.current = false
      setStep('telegram-otp')
      otpForm.reset()
      track('telegram_intent_requested')
    } catch (err) {
      toast.error(extractError(err, 'Не удалось начать вход через Telegram'), { duration: 5000 })
    } finally {
      setTelegramLoading(false)
    }
  }

  async function submitTelegramOtp({ code }: OtpForm) {
    setLoading(true)
    try {
      // Telegram deeplink (TelegramLoginService) is on the LEGACY strict path
      // per the PR-1 carve-out (session-state coupling). Always send regData
      // for the deeplink flow regardless of split-consent flag — backend will
      // throw on missing legalContext otherwise.
      const res = await authApi.telegramVerify(telegramSession, code, buildRegistrationData())
      const tokens = res.data.data!

      // Defensive: in case the backend ever issues a pending here (would be
      // surprising for the deeplink flow), surface the consent step rather
      // than crashing.
      if (tokens.result === 'registration_pending' && tokens.pendingRegistration) {
        setPendingToken(tokens.pendingRegistration.pendingToken)
        track('auth_consent_step_shown', { mode: 'telegram' })
        setStep('consent')
        return
      }

      await createSession(tokens.refreshToken)
      setTokens(tokens.accessToken, tokens.refreshToken)
      track('auth_success', { mode: 'telegram' })

      if (tokens.newUser) {
        setStep('name')
      } else {
        const meRes = await authApi.whoami()
        const me = meRes.data.data
        if (!me) throw new Error('whoami returned empty data')
        setUser(me)
        completeAuth()
      }
      // 38-ФЗ ст.18 — legacy marketing path for deeplink (always-fire because
      // deeplink doesn't take the split-consent path).
      if (legalAcceptance.marketingOptIn) {
        consentApi.updateAuth({ marketing: 'GRANTED' }).catch(() => { /* silent */ })
      }
    } catch (err) {
      toast.error(extractError(err, 'Неверный код'))
      track('auth_failed', { mode: 'telegram' })
    } finally {
      setLoading(false)
    }
  }

  /**
   * Re-request the OTP for the identifier already captured on the identifier
   * step, without leaving the otp step. Routes by the active mode and reuses
   * the same request handlers (captcha execute + "Код отправлен" toast).
   */
  async function resendOtp() {
    if (mode === 'phone' && isPhoneAuthEnabled()) {
      await submitPhone()
    } else {
      await submitEmail({ email: identifier })
    }
  }

  /** Re-request the magic-link email for the current identifier without leaving the sent step. */
  async function resendMagicLink() {
    await submitMagicLink({ email: identifier })
  }

  // ── OTP auto-submit ────────────────────────────────────────────────────

  // Latest callback refs to avoid stale closures in the stable handleOtpAutoSubmit
  const submitOtpRef = useRef(submitOtp)
  submitOtpRef.current = submitOtp
  const submitTelegramOtpRef = useRef(submitTelegramOtp)
  submitTelegramOtpRef.current = submitTelegramOtp

  // react-hook-form's `handleSubmit` is stable across renders, but ESLint can't prove
  // that — pin via a ref so we can drop the exhaustive-deps suppression. Using
  // otpForm in deps directly would re-create handleOtpAutoSubmit on every form-state
  // change (touched, errors) and reopen the rapid-retype race the comment describes.
  const handleSubmitRef = useRef(otpForm.handleSubmit)
  handleSubmitRef.current = otpForm.handleSubmit

  // Track which OTP value we already submitted so a re-render of the effect
  // (caused by `step`/`loading` flipping after a successful submit) doesn't
  // re-fire the same code. Without this, the post-success state cascade
  // (`setLoading(false)` → `setStep('name')`) re-creates handleOtpAutoSubmit's
  // identity, the dep-array effect runs again with otpValue still '000000',
  // and the second /verify call returns 401 because the OTP row is already
  // marked verified server-side. User saw "Неверный код" toast spam after
  // login actually succeeded.
  const lastSubmittedOtpRef = useRef<string>('')

  const handleOtpAutoSubmit = useCallback(() => {
    if (submittedRef.current || loading) return
    submittedRef.current = true
    const fn = step === 'telegram-otp' ? submitTelegramOtpRef.current : submitOtpRef.current
    // Keep the gate locked until the submission fully settles (success OR failure).
    // Resetting inside `.catch` used to fire before the inner submitOtp's `finally`
    // had flipped `loading` back to false, opening a narrow window where a rapid
    // clear+retype could enter the guard before the spinner caught up. `.finally`
    // runs after both paths settle; on success the component unmounts before the
    // next auto-submit check can fire, on failure the user is free to retype.
    handleSubmitRef.current(fn)().finally(() => { submittedRef.current = false })
  }, [step, loading])

  // Stable ref so the auto-submit effect can fire ONLY on otpValue change —
  // not on every callback-identity tick. Re-firing on identity change was
  // the cause of the 401 toast spam after a successful submit.
  const handleOtpAutoSubmitRef = useRef(handleOtpAutoSubmit)
  handleOtpAutoSubmitRef.current = handleOtpAutoSubmit

  useEffect(() => {
    if (otpValue?.length !== 6 || !/^\d{6}$/.test(otpValue)) return
    if (lastSubmittedOtpRef.current === otpValue) return
    lastSubmittedOtpRef.current = otpValue
    handleOtpAutoSubmitRef.current()
  }, [otpValue])

  // ── OTP back ───────────────────────────────────────────────────────────

  function handleOtpBack() {
    submittedRef.current = false
    setStep('identifier')
    otpForm.reset()
  }

  // ── Reset ──────────────────────────────────────────────────────────────

  function reset() {
    setStep('identifier')
    setMode(initialMode)
    setIdentifier('')
    setLoading(false)
    setNameValue('')
    setTelegramSession('')
    setTelegramLoading(false)
    setTurnstileToken(null)
    setPhone(null)
    setPhoneReady(false)
    setClaimableStub(null)
    setClaimDecision(false)
    setLegalAcceptance(initialLegalAcceptanceState)
    setDemographics(initialDemographicsState)
    setPendingToken(null)
    consentSubmittingRef.current = false
    submittedRef.current = false
    emailForm.reset()
    otpForm.reset()
  }

  /**
   * Slim consent step birthDate setter — propagates to demographics and
   * derives birthDateValid via shared `isAdult`. Done here so the consent
   * step doesn't need to import date-fns + age helpers itself.
   */
  function setBirthDate(birthDate: string | null) {
    const today = new Date()
    setDemographics({
      ...demographics,
      birthDate,
      birthDateValid: birthDate === null || isAdult(birthDate, today),
    })
  }

  return {
    step,
    mode,
    identifier,
    loading,
    nameValue,
    telegramLoading,
    turnstileToken,
    canSubmitOtp,
    phone,
    phoneReady,
    claimableStub,
    legalAcceptance,
    demographics,
    emailForm,
    otpForm,
    switchMode,
    submitPhone,
    submitEmail,
    goToMagicLink,
    submitMagicLink,
    handleMagicLinkBack,
    verifyMagicLinkToken,
    submitOtp,
    submitTelegramOtp,
    resendOtp,
    resendMagicLink,
    confirmClaim,
    submitConsent,
    submitName,
    startTelegramLogin,
    handleOtpBack,
    handleConsentBack,
    setPhone,
    setPhoneReady,
    setNameValue,
    setTurnstileToken,
    registerCaptchaExecute,
    setLegalAcceptance,
    setDemographics,
    setBirthDate,
    reset,
  }
}
