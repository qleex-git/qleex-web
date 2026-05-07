'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { authApi } from '@/lib/api'
import type { AccountContext } from '@/lib/account-context'
import { useAuthStore } from '@/stores/auth'
import { createSession } from '@/lib/auth-session'
import { track } from '@/lib/analytics'
import { extractError } from '@/app/auth/utils'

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

  // Reset
  reset: () => void
}

export function useAuthFlow(options: UseAuthFlowOptions = {}): AuthFlow {
  const { registrationContext = 'CLIENT', onComplete } = options

  const [step, setStep] = useState<AuthStep>('identifier')
  const [mode, setMode] = useState<AuthMode>('phone')
  const [identifier, setIdentifier] = useState('')
  const [loading, setLoading] = useState(false)
  const [nameValue, setNameValue] = useState('')
  const [telegramSession, setTelegramSession] = useState('')
  const [telegramLoading, setTelegramLoading] = useState(false)
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null)
  const [phone, setPhone] = useState<string | null>(null)
  const [phoneReady, setPhoneReady] = useState(false)

  const turnstileRequired = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY)
  const canSubmitOtp = !turnstileRequired || Boolean(turnstileToken)

  const submittedRef = useRef(false)

  const { setTokens, setUser } = useAuthStore()

  // ── Forms ──────────────────────────────────────────────────────────────

  const emailForm = useForm<EmailForm>({ resolver: zodResolver(emailSchema) })
  const otpForm = useForm<OtpForm>({ resolver: zodResolver(otpSchema) })
  const otpValue = otpForm.watch('code')

  // ── Mode switching ─────────────────────────────────────────────────────

  function switchMode(m: AuthMode) {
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
      const res = mode === 'phone'
        ? await authApi.verifyPhoneOtp(identifier, code, registrationContext)
        : await authApi.verifyEmailOtp(identifier, code, registrationContext)
      const tokens = res.data.data!
      await createSession(tokens.refreshToken)
      setTokens(tokens.accessToken, tokens.refreshToken)
      track('auth_success', { mode })

      if (tokens.newUser) {
        setStep('name')
      } else {
        const meRes = await authApi.whoami()
        setUser(meRes.data.data!)
        completeAuth()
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
    setLoading(true)
    try {
      const res = await authApi.updateMe({ name: trimmed })
      setUser(res.data.data!)
      completeAuth()
    } catch (err) {
      toast.error(extractError(err, 'Не удалось сохранить имя'))
    } finally {
      setLoading(false)
    }
  }

  async function startTelegramLogin() {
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
      const res = await authApi.telegramVerify(telegramSession, code)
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
    setMode('phone')
    setIdentifier('')
    setLoading(false)
    setNameValue('')
    setTelegramSession('')
    setTelegramLoading(false)
    setTurnstileToken(null)
    setPhone(null)
    setPhoneReady(false)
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
    reset,
  }
}
