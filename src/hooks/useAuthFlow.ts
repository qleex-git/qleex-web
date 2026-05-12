'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { authApi } from '@/lib/api'
import type { RegistrationData } from '@/lib/api/auth'
import { consentApi } from '@/lib/consent-api'
import type { AccountContext } from '@/lib/account-context'
import { useAuthStore } from '@/stores/auth'
import { createSession } from '@/lib/auth-session'
import { track } from '@/lib/analytics'
import { isPhoneAuthEnabled } from '@/lib/features'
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

export type AuthStep = 'identifier' | 'otp' | 'telegram-otp' | 'name'
export type AuthMode = 'phone' | 'email'

const emailSchema = z.object({ email: z.string().email('Похоже, адрес введён неверно') })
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
  legalAcceptance: LegalAcceptanceState
  demographics: DemographicsState

  // Forms
  emailForm: ReturnType<typeof useForm<EmailForm>>
  otpForm: ReturnType<typeof useForm<OtpForm>>

  // Actions
  switchMode: (m: AuthMode) => void
  submitPhone: () => Promise<void>
  submitEmail: (data: EmailForm) => Promise<void>
  submitOtp: (data: OtpForm) => Promise<void>
  submitTelegramOtp: (data: OtpForm) => Promise<void>
  submitName: () => Promise<void>
  startTelegramLogin: () => Promise<void>
  handleOtpBack: () => void
  setPhone: (phone: string | null) => void
  setPhoneReady: (ready: boolean) => void
  setNameValue: (name: string) => void
  setTurnstileToken: (token: string | null) => void
  setLegalAcceptance: (next: LegalAcceptanceState) => void
  setDemographics: (next: DemographicsState) => void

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
  const [legalAcceptance, setLegalAcceptance] = useState<LegalAcceptanceState>(
    initialLegalAcceptanceState,
  )
  const [demographics, setDemographics] = useState<DemographicsState>(
    initialDemographicsState,
  )

  const turnstileRequired = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY)
  const canSubmitOtp = !turnstileRequired || Boolean(turnstileToken)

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
    setLoading(true)
    try {
      await authApi.requestPhoneOtp(phone, turnstileToken)
      setTurnstileToken(null)
      setIdentifier(phone)
      submittedRef.current = false
      setStep('otp')
      toast.success('Код отправлен')
      track('otp_requested', { mode: 'phone' })
    } catch (err) {
      toast.error(extractError(err, 'Не удалось отправить код'))
    } finally {
      setLoading(false)
    }
  }

  async function submitEmail({ email }: EmailForm) {
    setLoading(true)
    try {
      await authApi.requestEmailOtp(email, turnstileToken)
      setTurnstileToken(null)
      setIdentifier(email)
      submittedRef.current = false
      setStep('otp')
      toast.success('Код отправлен')
      track('otp_requested', { mode: 'email' })
    } catch (err) {
      toast.error(extractError(err, 'Не удалось отправить код'))
    } finally {
      setLoading(false)
    }
  }

  async function submitOtp({ code }: OtpForm) {
    setLoading(true)
    try {
      const regData = buildRegistrationData()
      // Same defense-in-depth pattern as submitPhone — phone branch must be
      // both selected AND flag-on. With flag off `mode` cannot become 'phone'
      // (switchMode is a no-op, initial mode coerced to email), so the email
      // path is reached even if a future call site forgets to honour the flag.
      const usePhone = mode === 'phone' && isPhoneAuthEnabled()
      const res = usePhone
        ? await authApi.verifyPhoneOtp(identifier, code, registrationContext, regData)
        : await authApi.verifyEmailOtp(identifier, code, registrationContext, regData)
      const tokens = res.data.data
      if (!tokens) throw new Error('Auth response missing tokens')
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
      // 38-ФЗ ст.18 — marketing opt-in is recorded as a separate consent
      // entry via the existing ConsentService rather than bundled into
      // registrationData. We send it post-verify (regardless of newUser
      // flag) so returning users who tick the box at re-registration also
      // update their preference. Failure here is non-fatal — the user is
      // already authenticated; the toast surfaces but doesn't block the
      // session.
      if (legalAcceptance.marketingOptIn) {
        consentApi.updateAuth({ marketing: 'GRANTED' }).catch(() => {
          // Silent — consent will be retried on next opportunity (banner
          // re-prompt, settings page).
        })
      }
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
      setUser(res.data.data!)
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
    setTelegramLoading(true)
    try {
      const res = await authApi.telegramIntent(registrationContext)
      const data = res.data.data!
      setTelegramSession(data.sessionToken)
      const deepLink = data.deepLink
      if (typeof deepLink === 'string' && deepLink.startsWith('https://t.me/')) {
        window.open(deepLink, '_blank', 'noopener,noreferrer')
      } else {
        throw new Error('Invalid deep link')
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
      const res = await authApi.telegramVerify(telegramSession, code, buildRegistrationData())
      const tokens = res.data.data!
      await createSession(tokens.refreshToken)
      setTokens(tokens.accessToken, tokens.refreshToken)
      track('auth_success', { mode: 'telegram' })

      if (tokens.newUser) {
        setStep('name')
      } else {
        const meRes = await authApi.whoami()
        setUser(meRes.data.data!)
        completeAuth()
      }
      // 38-ФЗ ст.18 — see submitOtp comment.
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
    setLegalAcceptance(initialLegalAcceptanceState)
    setDemographics(initialDemographicsState)
    submittedRef.current = false
    emailForm.reset()
    otpForm.reset()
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
    legalAcceptance,
    demographics,
    emailForm,
    otpForm,
    switchMode,
    submitPhone,
    submitEmail,
    submitOtp,
    submitTelegramOtp,
    submitName,
    startTelegramLogin,
    handleOtpBack,
    setPhone,
    setPhoneReady,
    setNameValue,
    setTurnstileToken,
    setLegalAcceptance,
    setDemographics,
    reset,
  }
}
