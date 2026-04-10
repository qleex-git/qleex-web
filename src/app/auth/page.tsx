'use client'

import { Suspense, useState, useMemo, useRef, useEffect, useCallback } from 'react'
import { useScrollIntoViewOnFocus } from '@/hooks/useScrollIntoViewOnFocus'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useRouter, useSearchParams } from 'next/navigation'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { authApi } from '@/lib/api'
import type { AccountContext } from '@/lib/account-context'
import { useAuthStore } from '@/stores/auth'
import { track } from '@/lib/analytics'
import { useHostContext } from '@/hooks/useHostContext'
import { useTMA } from '@/hooks/useTelegramApp'
import { ensureTelegramLoggedIn } from '@/hooks/useTMAAutoLogin'
import { sanitizeReturnTo } from '@/lib/routes'
import type { HostContext } from '@/lib/routes'
import { extractError, getDefaultRedirect } from './utils'
import {
  AuthIdentifierStep,
  AuthOtpStep,
  AuthTelegramOtpStep,
  AuthNameStep,
} from './steps'
import { MasterAuthPage } from '@/features/auth/MasterAuthPage'
import { AdminAuthPage } from '@/features/auth/AdminAuthPage'
import { SupportAuthPage } from '@/features/auth/SupportAuthPage'

type Step = 'identifier' | 'otp' | 'telegram-otp' | 'name'
type Mode = 'phone' | 'email'

const emailSchema = z.object({ email: z.string().email('Похоже, адрес введён неверно') })
const otpSchema = z.object({ code: z.string().length(6, 'Код из 6 цифр') })
type EmailForm = z.infer<typeof emailSchema>
type OtpForm = z.infer<typeof otpSchema>

function AuthInner() {
  const searchParams = useSearchParams()
  const ctx = useHostContext()
  const rawReturnTo = searchParams.get('returnTo')
  const rawFrom = searchParams.get('from')
  const returnTo = useMemo(() => {
    const defaultRedirect = getDefaultRedirect(ctx)
    // M1 fix: use 'client' whitelist for dev context (not undefined which skips whitelist)
    const hostForSanitize: Exclude<HostContext, 'dev'> =
      ctx !== 'dev' ? ctx as Exclude<HostContext, 'dev'> : 'client'
    return sanitizeReturnTo(
      rawReturnTo ?? rawFrom,
      defaultRedirect,
      hostForSanitize,
    )
  }, [rawReturnTo, rawFrom, ctx])

  // ── All hooks MUST be called before any conditional return (Rules of Hooks) ──
  const registrationContext: AccountContext = ctx === 'master' ? 'MASTER' as AccountContext : 'CLIENT'

  const { isTMA, rawInitData } = useTMA()
  const [tmaLoginFailed, setTmaLoginFailed] = useState(false)
  const tmaAttemptedRef = useRef(false)

  const [step, setStep] = useState<Step>('identifier')
  const [mode, setMode] = useState<Mode>('phone')
  const [identifier, setIdentifier] = useState('')
  const [loading, setLoading] = useState(false)
  const [nameValue, setNameValue] = useState('')
  const [telegramSession, setTelegramSession] = useState('')
  const [telegramLoading, setTelegramLoading] = useState(false)
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null)

  const turnstileRequired = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY)
  const canSubmitOtp = !turnstileRequired || Boolean(turnstileToken)

  const cardRef = useRef<HTMLDivElement>(null)
  useScrollIntoViewOnFocus(cardRef)

  const [phone, setPhone] = useState<string | null>(null)
  const [phoneReady, setPhoneReady] = useState(false)

  const submittedRef = useRef(false)

  const { setTokens, setUser, isAuthenticated, logout } = useAuthStore()
  const router = useRouter()

  // ── Subdomain-specific self-contained auth pages ─────────────────────
  if (ctx === 'master') return <MasterAuthPage registrationContext="MASTER" returnTo={returnTo} />
  if (ctx === 'admin') return <AdminAuthPage returnTo={returnTo} />
  if (ctx === 'support') return <SupportAuthPage returnTo={returnTo} />

  // ── Client / Dev — standard auth flow below ─────────────────────────

  // Client auth — always redirect after login (no role check needed)
  function completeLogin() {
    router.replace(returnTo)
    toast.success('Вы вошли!')
  }

  // ── TMA auto-login ──────────────────────────────────────────────────────

  useEffect(() => {
    if (isTMA !== true || !rawInitData || tmaAttemptedRef.current) return
    if (isAuthenticated) return
    tmaAttemptedRef.current = true

    ensureTelegramLoggedIn(rawInitData).then((ok) => {
      if (ok) {
        router.replace(returnTo)
        toast.success('Вы вошли!')
      } else {
        setTmaLoginFailed(true)
        toast.error('Сессия Telegram устарела. Закройте и откройте Mini App заново', { duration: 8000 })
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isTMA, rawInitData, isAuthenticated])

  useEffect(() => {
    if (isAuthenticated && step === 'identifier') router.replace(returnTo)
  }, [isAuthenticated, step, returnTo, router])

  // ── Forms ───────────────────────────────────────────────────────────────

  const emailForm = useForm<EmailForm>({ resolver: zodResolver(emailSchema) })
  const otpForm = useForm<OtpForm>({ resolver: zodResolver(otpSchema) })
  const otpValue = otpForm.watch('code')

  function switchMode(m: Mode) {
    setMode(m)
    setPhone(null)
    setPhoneReady(false)
    emailForm.reset()
    track('auth_mode_switch', { mode: m })
  }

  // ── Mutations ───────────────────────────────────────────────────────────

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
      setTokens(tokens.accessToken, tokens.refreshToken)
      track('auth_success', { mode })

      if (tokens.newUser) {
        setStep('name')
      } else {
        const meRes = await authApi.whoami()
        const user = meRes.data.data!
        setUser(user)
        completeLogin()
      }
    } catch (err) {
      toast.error(extractError(err, 'Неверный код'))
      track('auth_failed', { mode })
    } finally {
      setLoading(false)
    }
  }

  async function submitName() {
    if (!nameValue.trim()) return
    setLoading(true)
    try {
      const res = await authApi.updateMe({ name: nameValue.trim() })
      const user = res.data.data!
      setUser(user)
      completeLogin()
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
      window.open(data.deepLink, '_blank', 'noopener,noreferrer')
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
      setTokens(tokens.accessToken, tokens.refreshToken)
      track('auth_success', { mode: 'telegram' })

      if (tokens.newUser) {
        setStep('name')
      } else {
        const meRes = await authApi.whoami()
        const user = meRes.data.data!
        setUser(user)
        completeLogin()
      }
    } catch (err) {
      toast.error(extractError(err, 'Неверный код'))
      track('auth_failed', { mode: 'telegram' })
    } finally {
      setLoading(false)
    }
  }

  // ── OTP auto-submit ─────────────────────────────────────────────────────

  // Latest callback refs to avoid stale closures in the stable handleOtpAutoSubmit
  const submitOtpRef = useRef(submitOtp)
  submitOtpRef.current = submitOtp
  const submitTelegramOtpRef = useRef(submitTelegramOtp)
  submitTelegramOtpRef.current = submitTelegramOtp

  const handleOtpAutoSubmit = useCallback(() => {
    if (submittedRef.current || loading) return
    submittedRef.current = true
    const fn = step === 'telegram-otp' ? submitTelegramOtpRef.current : submitOtpRef.current
    otpForm.handleSubmit(fn)().catch(() => { submittedRef.current = false })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, loading])

  useEffect(() => {
    if (otpValue?.length === 6 && /^\d{6}$/.test(otpValue)) handleOtpAutoSubmit()
  }, [otpValue, handleOtpAutoSubmit])

  // ── OTP back handler ────────────────────────────────────────────────────

  function handleOtpBack() {
    submittedRef.current = false
    setStep('identifier')
    otpForm.reset()
  }

  // ── TMA early returns ───────────────────────────────────────────────────

  if (isTMA === true && !isAuthenticated && !tmaLoginFailed) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-surface-base">
        <div className="text-center space-y-3">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <p className="text-sm text-text-muted">Входим...</p>
        </div>
      </div>
    )
  }

  if (isTMA === true && tmaLoginFailed && !isAuthenticated) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-surface-base px-4">
        <div className="w-full max-w-sm text-center space-y-4">
          <p className="text-lg font-semibold">Не удалось войти</p>
          <p className="text-sm text-text-muted">Сессия Telegram устарела. Закройте и откройте Mini App заново.</p>
          <Button
            className="w-full rounded-2xl h-12 text-base font-semibold"
            onClick={() => window.location.reload()}
          >
            Обновить
          </Button>
        </div>
      </div>
    )
  }

  // ── Main render ─────────────────────────────────────────────────────────

  const authSteps = (
    <>
      {step === 'identifier' && (
        <AuthIdentifierStep
          viewModel={{ mode, ctx, loading, canSubmitOtp, phone, phoneReady, emailForm }}
          telegram={{ available: !isTMA, loading: telegramLoading }}
          turnstile={{ token: turnstileToken, onSuccess: setTurnstileToken, onExpire: () => setTurnstileToken(null) }}
          onModeSwitch={switchMode}
          onSubmitPhone={submitPhone}
          onSubmitEmail={submitEmail}
          onStartTelegram={startTelegramLogin}
          onPhoneChange={setPhone}
          onPhoneReady={setPhoneReady}
          onBack={() => router.replace(returnTo)}
        />
      )}
      {step === 'otp' && (
        <AuthOtpStep identifier={identifier} otpForm={otpForm} loading={loading} onSubmit={submitOtp} onBack={handleOtpBack} />
      )}
      {step === 'telegram-otp' && (
        <AuthTelegramOtpStep otpForm={otpForm} loading={loading} onSubmit={submitTelegramOtp} onBack={handleOtpBack} />
      )}
      {step === 'name' && (
        <AuthNameStep name={nameValue} loading={loading} onNameChange={setNameValue} onSubmit={submitName} />
      )}
    </>
  )

  // ── Client / Dev — standard light theme (master/admin/support early-returned above) ──

  return (
    <div className="fixed inset-0 overflow-y-auto bg-surface-base">
      <div className="flex min-h-full items-center justify-center px-4 pt-[calc(1rem+var(--sai-top))] pb-[calc(1rem+var(--sai-bottom))]">
        <div className="w-full max-w-sm">
          <div ref={cardRef} className="rounded-3xl bg-white border shadow-xl p-7 space-y-5">
            {authSteps}
          </div>
        </div>
      </div>
    </div>
  )
}

export default function AuthPage() {
  return (
    <Suspense fallback={<div className="fixed inset-0 bg-surface-base" />}>
      <AuthInner />
    </Suspense>
  )
}
