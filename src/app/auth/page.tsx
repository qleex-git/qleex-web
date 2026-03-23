'use client'

import { Suspense, useState, useMemo, useRef, useEffect, useCallback } from 'react'
import { useScrollIntoViewOnFocus } from '@/hooks/useScrollIntoViewOnFocus'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useRouter, useSearchParams } from 'next/navigation'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { authApi } from '@/lib/api'
import type { AccountContext } from '@/lib/account-context'
import { useAuthStore } from '@/stores/auth'
import { ChevronLeft } from 'lucide-react'
import { cn } from '@/lib/utils'
import { track } from '@/lib/analytics'
import { isAxiosError } from 'axios'
import { useHostContext } from '@/hooks/useHostContext'
import { useTMA } from '@/hooks/useTelegramApp'
import { ensureTelegramLoggedIn } from '@/hooks/useTMAAutoLogin'
import { sanitizeReturnTo } from '@/lib/routes'
import { CrossDomainLink } from '@/components/shared/CrossDomainLink'
import { TurnstileWidget } from '@/components/auth/TurnstileWidget'
import { PhoneInput } from '@/components/auth/PhoneInput'
import type { HostContext } from '@/lib/routes'

function extractError(err: unknown, fallback: string): string {
  if (isAxiosError(err)) {
    if (err.response?.status === 429) return 'Слишком много попыток. Подождите минуту'
    const msg = err.response?.data?.error ?? err.response?.data?.message
    if (msg) return msg
    if (err.response) return `${fallback} (${err.response.status})`
    if (err.code === 'ERR_NETWORK') return `${fallback}: сервер недоступен`
  }
  return fallback
}

type Step = 'identifier' | 'otp' | 'telegram-otp' | 'name'
type Mode = 'phone' | 'email'

const emailSchema = z.object({ email: z.string().email('Похоже, адрес введён неверно') })
const otpSchema = z.object({ code: z.string().length(6, 'Код из 6 цифр') })
type EmailForm = z.infer<typeof emailSchema>
type OtpForm = z.infer<typeof otpSchema>

function getDefaultRedirect(ctx: HostContext): string {
  switch (ctx) {
    case 'master': return '/dashboard'
    case 'admin': return '/dashboard'
    case 'support': return '/dashboard'
    default: return '/masters'
  }
}

function getAuthSubtitle(ctx: HostContext): string {
  switch (ctx) {
    case 'master': return 'Вход для мастеров'
    case 'admin': return 'Администрирование'
    default: return 'Войдите, чтобы продолжить'
  }
}

function AuthInner() {
  const searchParams = useSearchParams()
  const ctx = useHostContext()
  const rawReturnTo = searchParams.get('returnTo')
  const rawFrom = searchParams.get('from')
  const returnTo = useMemo(() => {
    const defaultRedirect = getDefaultRedirect(ctx)
    const hostForSanitize: Exclude<HostContext, 'dev'> | undefined =
      ctx !== 'dev' ? ctx as Exclude<HostContext, 'dev'> : undefined
    return sanitizeReturnTo(
      rawReturnTo ?? rawFrom,
      defaultRedirect,
      hostForSanitize,
    )
  }, [rawReturnTo, rawFrom, ctx])

  // MASTER только если ctx === 'master'. admin/support/dev → CLIENT
  const registrationContext: AccountContext = ctx === 'master' ? 'MASTER' : 'CLIENT'

  const { isTMA, rawInitData } = useTMA()
  const [tmaLoginFailed, setTmaLoginFailed] = useState(false)
  const tmaAttemptedRef = useRef(false)

  const [step, setStep] = useState<Step>('identifier')
  const [mode, setMode] = useState<Mode>('phone')
  const [identifier, setIdentifier] = useState('')
  const [loading, setLoading] = useState(false)
  const [emailErrorKey, setEmailErrorKey] = useState(0)
  const emailErrorRef = useRef<HTMLDivElement>(null)
  const [nameValue, setNameValue] = useState('')
  const [telegramSession, setTelegramSession] = useState('')
  const [telegramLoading, setTelegramLoading] = useState(false)
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null)

  const turnstileRequired = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY)
  const canSubmitOtp = !turnstileRequired || Boolean(turnstileToken)

  // iOS keyboard scroll
  const cardRef = useRef<HTMLDivElement>(null)
  useScrollIntoViewOnFocus(cardRef)

  // Phone state (managed by PhoneInput component)
  const [phone, setPhone] = useState<string | null>(null)
  const [phoneReady, setPhoneReady] = useState(false)

  // OTP auto-submit
  const submittedRef = useRef(false)

  const { setTokens, setUser, isAuthenticated } = useAuthStore()
  const router = useRouter()

  // TMA auto-login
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

  // Redirect if already authenticated (only on initial load, not during auth flow)
  useEffect(() => {
    if (isAuthenticated && step === 'identifier') router.replace(returnTo)
  }, [isAuthenticated, step, returnTo, router])

  const emailForm = useForm<EmailForm>({ resolver: zodResolver(emailSchema) })
  const otpForm = useForm<OtpForm>({ resolver: zodResolver(otpSchema) })
  const emailValue = emailForm.watch('email') ?? ''
  const otpValue = otpForm.watch('code')

  // Shake-анимация ошибки email
  useEffect(() => {
    if (!emailErrorRef.current) return
    emailErrorRef.current.animate(
      [
        { transform: 'translateX(0)' },
        { transform: 'translateX(-6px)' },
        { transform: 'translateX(6px)' },
        { transform: 'translateX(-4px)' },
        { transform: 'translateX(4px)' },
        { transform: 'translateX(0)' },
      ],
      { duration: 350, easing: 'ease-in-out' }
    )
  }, [emailErrorKey])

  function switchMode(m: Mode) {
    setMode(m)
    setPhone(null)
    setPhoneReady(false)
    emailForm.reset()
    track('auth_mode_switch', { mode: m })
  }

  async function submitPhone() {
    if (!phone || !phoneReady) return
    const full = phone
    setLoading(true)
    try {
      await authApi.requestPhoneOtp(full, turnstileToken)
      setTurnstileToken(null)
      setIdentifier(full)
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
        setUser(meRes.data.data!)
        router.replace(returnTo)
        toast.success('Вы вошли!')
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
      setUser(res.data.data!)
      router.replace(returnTo)
      toast.success('Добро пожаловать!')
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
      window.open(data.deepLink, '_blank')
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
        setUser(meRes.data.data!)
        router.replace(returnTo)
        toast.success('Вы вошли!')
      }
    } catch (err) {
      toast.error(extractError(err, 'Неверный код'))
      track('auth_failed', { mode: 'telegram' })
    } finally {
      setLoading(false)
    }
  }

  // Auto-submit OTP when 6 digits entered
  const handleOtpAutoSubmit = useCallback(() => {
    if (submittedRef.current || loading) return
    submittedRef.current = true
    const fn = step === 'telegram-otp' ? submitTelegramOtp : submitOtp
    otpForm.handleSubmit(fn)().catch(() => { submittedRef.current = false })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, loading])

  useEffect(() => {
    if (otpValue?.length === 6 && /^\d{6}$/.test(otpValue)) handleOtpAutoSubmit()
  }, [otpValue, handleOtpAutoSubmit])

  // TMA auto-login in progress
  if (isTMA === true && !isAuthenticated && !tmaLoginFailed) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-background">
        <div className="text-center space-y-3">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <p className="text-sm text-muted-foreground">Входим...</p>
        </div>
      </div>
    )
  }

  // TMA login failed — show retry
  if (isTMA === true && tmaLoginFailed && !isAuthenticated) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-background px-4">
        <div className="w-full max-w-sm text-center space-y-4">
          <p className="text-lg font-semibold">Не удалось войти</p>
          <p className="text-sm text-muted-foreground">Сессия Telegram устарела. Закройте и откройте Mini App заново.</p>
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

  return (
    <div className="fixed inset-0 overflow-y-auto bg-background">
      <div className="flex min-h-full items-center justify-center px-4 pt-[calc(1rem+var(--sai-top))] pb-[calc(1rem+var(--sai-bottom))]">

        <div className="w-full max-w-sm">

          {/* Карточка */}
          <div ref={cardRef} className="rounded-3xl bg-card border shadow-xl p-7 space-y-5">

            {/* Заголовок */}
            {step === 'identifier' ? (
              <div className="space-y-1">
                {/* Кнопка назад слева + заголовок по центру + спейсер справа */}
                <div className="flex items-center">
                  <button
                    onClick={() => router.replace(returnTo)}
                    aria-label="Назад"
                    className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    <ChevronLeft size={20} />
                  </button>
                  <p className="flex flex-1 items-center justify-center gap-2 text-2xl font-bold tracking-tight">
                    <span className="text-primary">Qleex</span>
                    <span className={cn(
                      "inline-flex items-center rounded-lg px-2 py-0.5 text-lg font-bold leading-tight text-white",
                      ctx === 'master' ? 'bg-orange-500' : 'bg-primary'
                    )}>
                      {ctx === 'master' ? 'PRO' : 'ID'}
                    </span>
                  </p>
                  <div className="w-11 shrink-0" />
                </div>
                <p className="text-center text-sm text-muted-foreground">{getAuthSubtitle(ctx)}</p>
                {ctx === 'master' && (
                  <div className="mt-3 space-y-1.5 text-left">
                    {['Записи и расписание', 'Напоминания клиентам', 'Профиль и портфолио'].map((text) => (
                      <p key={text} className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span className="h-1 w-1 rounded-full bg-orange-500 shrink-0" />
                        {text}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            ) : step === 'otp' || step === 'telegram-otp' ? (
              <div className="flex items-center gap-3">
                <button
                  onClick={() => { submittedRef.current = false; setStep('identifier'); otpForm.reset() }}
                  aria-label="Назад"
                  className="flex size-11 items-center justify-center rounded-xl hover:bg-muted transition-colors text-muted-foreground"
                >
                  <ChevronLeft size={18} />
                </button>
                <p className="font-semibold">Введите код</p>
              </div>
            ) : (
              <div className="space-y-1">
                <p className="text-lg font-semibold">Как вас зовут?</p>
                <p className="text-sm text-muted-foreground">Это имя увидят мастера при записи</p>
              </div>
            )}

            {/* ── OTP ──────────────────────────────────────────────── */}
            {step === 'otp' && (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Мы отправили 6-значный код для{' '}
                  <span className="font-medium text-foreground">{identifier}</span>
                </p>
                <form onSubmit={otpForm.handleSubmit(submitOtp)} className="space-y-3">
                  <Input
                    data-testid="auth-otp-input"
                    placeholder="000000"
                    maxLength={6}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    aria-label="Код подтверждения"
                    className="h-13 rounded-2xl text-center text-2xl tracking-[0.5em] font-mono bg-muted/40 border-0 focus-visible:ring-1"
                    autoFocus
                    {...otpForm.register('code')}
                  />
                  {otpForm.formState.errors.code && (
                    <p className="text-destructive text-xs text-center">
                      {otpForm.formState.errors.code.message}
                    </p>
                  )}
                  <Button
                    data-testid="auth-submit-btn"
                    type="submit"
                    className="w-full rounded-2xl h-12 text-base font-semibold"
                    disabled={loading}
                  >
                    {loading ? 'Проверяем...' : 'Войти'}
                  </Button>
                </form>
              </div>
            )}

            {/* ── Telegram OTP ─────────────────────────────────────── */}
            {step === 'telegram-otp' && (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Мы отправили 6-значный код в Telegram. Введите код от бота.
                </p>
                <form onSubmit={otpForm.handleSubmit(submitTelegramOtp)} className="space-y-3">
                  <Input
                    placeholder="000000"
                    maxLength={6}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    aria-label="Код подтверждения"
                    className="h-13 rounded-2xl text-center text-2xl tracking-[0.5em] font-mono bg-muted/40 border-0 focus-visible:ring-1"
                    autoFocus
                    {...otpForm.register('code')}
                  />
                  {otpForm.formState.errors.code && (
                    <p className="text-destructive text-xs text-center">
                      {otpForm.formState.errors.code.message}
                    </p>
                  )}
                  <Button
                    type="submit"
                    className="w-full rounded-2xl h-12 text-base font-semibold"
                    disabled={loading}
                  >
                    {loading ? 'Проверяем...' : 'Войти'}
                  </Button>
                </form>
              </div>
            )}

            {/* ── Name ────────────────────────────────────────────── */}
            {step === 'name' && (
              <div className="space-y-4">
                <Input
                  data-testid="auth-name-input"
                  placeholder="Ваше имя"
                  aria-label="Ваше имя"
                  value={nameValue}
                  onChange={(e) => setNameValue(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); submitName() } }}
                  className="h-13 rounded-2xl text-center text-lg bg-muted/40 border-0 focus-visible:ring-1"
                  autoFocus
                />
                <Button
                  data-testid="auth-name-submit-btn"
                  className="w-full rounded-2xl h-12 text-base font-semibold"
                  disabled={loading || !nameValue.trim()}
                  onClick={submitName}
                >
                  {loading ? 'Сохраняем...' : 'Продолжить'}
                </Button>
              </div>
            )}

            {/* ── Identifier ───────────────────────────────────────── */}
            {step === 'identifier' && (
              <div className="space-y-4">

                {/* Табы */}
                <div className="flex rounded-2xl bg-muted p-1 gap-1">
                  {(['phone', 'email'] as Mode[]).map((m) => (
                    <button
                      key={m}
                      onClick={() => switchMode(m)}
                      data-testid={m === 'phone' ? 'auth-mode-phone' : 'auth-mode-email'}
                      className={cn(
                        'flex-1 rounded-xl py-2 text-sm font-medium transition-all',
                        mode === m
                          ? 'bg-background text-foreground shadow-sm'
                          : 'text-muted-foreground hover:text-foreground'
                      )}
                    >
                      {m === 'phone' ? 'Телефон' : 'Email'}
                    </button>
                  ))}
                </div>

                {/* Поле телефона */}
                {mode === 'phone' && (
                  <PhoneInput
                    onChange={setPhone}
                    onReady={setPhoneReady}
                    onSubmit={submitPhone}
                    disabled={loading}
                    autoFocus
                  />
                )}

                {/* Поле email */}
                {mode === 'email' && (
                  <form id="email-form" noValidate onSubmit={emailForm.handleSubmit(submitEmail, () => setEmailErrorKey(k => k + 1))}>
                    <input
                      type="email"
                      inputMode="email"
                      placeholder="you@example.com"
                      autoFocus
                      data-testid="auth-email-input"
                      aria-label="Электронная почта"
                      className={cn(
                        'h-14 w-full rounded-2xl bg-muted/40 border-2 outline-none transition-all text-xl font-medium px-4 placeholder:text-xl placeholder:font-medium placeholder:text-muted-foreground',
                        emailForm.formState.errors.email
                          ? 'border-destructive focus:border-destructive'
                          : 'border-transparent focus:border-primary hover:border-border'
                      )}
                      {...emailForm.register('email')}
                    />
                    {emailForm.formState.errors.email && (
                      <div
                        ref={emailErrorRef}
                        className="mt-2 text-destructive text-sm leading-snug"
                      >
                        {emailForm.formState.errors.email.message} — проверьте формат,
                        например <span className="font-medium">name@example.com</span>
                      </div>
                    )}
                  </form>
                )}

                {/* Социальные провайдеры */}
                <div className="flex items-center gap-2">
                  <div className="flex-1 border-t" />
                  <span className="text-xs text-muted-foreground px-2">или</span>
                  <div className="flex-1 border-t" />
                </div>
                <div className="flex justify-center gap-3">
                  {/* Telegram — hidden inside TMA */}
                  {!isTMA && (
                    <button
                      onClick={startTelegramLogin}
                      disabled={telegramLoading || loading}
                      data-testid="auth-mode-telegram"
                      title="Telegram"
                      className={cn(
                        'flex h-12 w-12 items-center justify-center rounded-2xl border bg-muted/40 transition-colors hover:bg-muted',
                        telegramLoading && 'animate-pulse'
                      )}
                    >
                      <svg viewBox="0 0 24 24" className="h-6 w-6" xmlns="http://www.w3.org/2000/svg">
                        <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.96 6.504-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.479.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" fill="#2AABEE"/>
                      </svg>
                    </button>
                  )}
                  {/* Google */}
                  <button
                    disabled
                    title="Google — скоро"
                    className="flex h-12 w-12 items-center justify-center rounded-2xl border bg-muted/40 opacity-50 cursor-not-allowed"
                  >
                    <svg viewBox="0 0 24 24" className="h-6 w-6" xmlns="http://www.w3.org/2000/svg">
                      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/>
                      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                    </svg>
                  </button>
                  {/* Apple */}
                  <button
                    disabled
                    title="Apple — скоро"
                    className="flex h-12 w-12 items-center justify-center rounded-2xl border bg-muted/40 opacity-50 cursor-not-allowed"
                  >
                    <svg viewBox="0 0 16 16" className="h-6 w-6 fill-foreground" xmlns="http://www.w3.org/2000/svg">
                      <path d="M11.182.008C11.148-.03 9.923.023 8.857 1.18c-1.066 1.156-.902 2.482-.878 2.516s1.52.087 2.475-1.258.762-2.391.728-2.43m3.314 11.733c-.048-.096-2.325-1.234-2.113-3.422s1.675-2.789 1.698-2.854-.597-.79-1.254-1.157a3.7 3.7 0 0 0-1.563-.434c-.108-.003-.483-.095-1.254.116-.508.139-1.653.589-1.968.607-.316.018-1.256-.522-2.267-.665-.647-.125-1.333.131-1.824.328-.49.196-1.422.754-2.074 2.237-.652 1.482-.311 3.83-.067 4.56s.625 1.924 1.273 2.796c.576.984 1.34 1.667 1.659 1.899s1.219.386 1.843.067c.502-.308 1.408-.485 1.766-.472.357.013 1.061.154 1.782.539.571.197 1.111.115 1.652-.105.541-.221 1.324-1.059 2.238-2.758q.52-1.185.473-1.282"/>
                    </svg>
                  </button>
                </div>

                <TurnstileWidget onSuccess={setTurnstileToken} onExpire={() => setTurnstileToken(null)} />

                {/* Кнопка «Далее» */}
                <Button
                  data-testid="auth-send-code-btn"
                  className="w-full rounded-2xl h-12 text-base font-semibold"
                  disabled={
                    loading || !canSubmitOtp ||
                    (mode === 'phone' && !phoneReady) ||
                    (mode === 'email' && !emailValue.trim())
                  }
                  onClick={mode === 'phone' ? submitPhone : undefined}
                  type={mode === 'email' ? 'submit' : 'button'}
                  form={mode === 'email' ? 'email-form' : undefined}
                >
                  {loading ? 'Отправляем...' : ctx === 'master' ? 'Войти в кабинет' : 'Далее'}
                </Button>

              </div>
            )}
          </div>

          {(ctx === 'client' || ctx === 'dev') && (
            <p className="mt-4 text-center text-sm text-muted-foreground">
              Вы мастер?{' '}
              <CrossDomainLink
                targetCtx="master"
                path="/auth"
                className="text-primary font-medium hover:underline"
              >
                Войти как мастер
              </CrossDomainLink>
            </p>
          )}
          {ctx === 'master' && (
            <p className="mt-4 text-center text-sm text-muted-foreground">
              Вы клиент?{' '}
              <CrossDomainLink
                targetCtx="client"
                path="/auth"
                className="text-primary font-medium hover:underline"
              >
                Запись к мастеру
              </CrossDomainLink>
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

export default function AuthPage() {
  return (
    <Suspense fallback={<div className="fixed inset-0 bg-background" />}>
      <AuthInner />
    </Suspense>
  )
}
