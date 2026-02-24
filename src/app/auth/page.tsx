'use client'

import { Suspense, useState, useMemo, useRef, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useRouter, useSearchParams } from 'next/navigation'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { authApi } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'
import { ChevronLeft, ChevronDown, Globe, X, Search } from 'lucide-react'
import { getAllCountries, buildPhoneMask, detectCountryFromDigits } from '@/lib/phone-countries'
import type { PhoneCountry } from '@/lib/phone-countries'
import { cn } from '@/lib/utils'

type Step = 'identifier' | 'otp'
type Mode = 'phone' | 'email'

const emailSchema = z.object({ email: z.string().email('Введите корректный email') })
const otpSchema = z.object({ code: z.string().length(4, 'Код из 4 цифр') })
type EmailForm = z.infer<typeof emailSchema>
type OtpForm = z.infer<typeof otpSchema>

function AuthInner() {
  const searchParams = useSearchParams()
  const from = searchParams.get('from') ?? '/'

  const [step, setStep] = useState<Step>('identifier')
  const [mode, setMode] = useState<Mode>('phone')
  const [identifier, setIdentifier] = useState('')
  const [loading, setLoading] = useState(false)

  // Phone state
  const [country, setCountry] = useState<PhoneCountry | null>(null)
  const [digits, setDigits] = useState('')
  const [pickerOpen, setPickerOpen] = useState(false)
  const [pickerQuery, setPickerQuery] = useState('')
  const pickerRef = useRef<HTMLDivElement>(null)
  const pickerSearchRef = useRef<HTMLInputElement>(null)

  const { setTokens, setUser } = useAuthStore()
  const router = useRouter()

  const emailForm = useForm<EmailForm>({ resolver: zodResolver(emailSchema) })
  const otpForm = useForm<OtpForm>({ resolver: zodResolver(otpSchema) })

  const countries = useMemo(() => getAllCountries(), [])
  const filteredCountries = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase()
    if (!q) return countries
    return countries.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.dialCode.includes(q) ||
        c.iso.toLowerCase().includes(q)
    )
  }, [countries, pickerQuery])

  const mask = country?.mask ?? '000000000000000'
  const maxDigits = country?.digits ?? 15
  const { filled, ghost } = useMemo(() => buildPhoneMask(digits, mask), [digits, mask])
  const phoneReady = !!country && digits.length >= maxDigits

  // Закрытие дропдауна по клику вне
  useEffect(() => {
    if (!pickerOpen) return
    function onDown(e: MouseEvent) {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setPickerOpen(false)
      }
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [pickerOpen])

  // Фокус на поиск при открытии
  useEffect(() => {
    if (pickerOpen) setTimeout(() => pickerSearchRef.current?.focus(), 50)
    else setPickerQuery('')
  }, [pickerOpen])

  function handlePhoneInput(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value.replace(/\D/g, '').slice(0, maxDigits)
    setDigits(raw)
    if (!country && raw.length >= 1) {
      const detected = detectCountryFromDigits(raw)
      if (detected) {
        const code = detected.dialCode.slice(1)
        const local = raw.startsWith(code) ? raw.slice(code.length) : raw
        setCountry(detected)
        setDigits(local.slice(0, detected.digits))
      }
    }
  }

  function clearPhone() {
    setDigits('')
    setCountry(null)
  }

  function switchMode(m: Mode) {
    setMode(m)
    setDigits('')
    setCountry(null)
    emailForm.reset()
  }

  async function submitPhone() {
    if (!country || !phoneReady) return
    const full = `${country.dialCode}${digits}`
    setLoading(true)
    try {
      await authApi.requestOtp(full)
      setIdentifier(full)
      setStep('otp')
      toast.success('Код отправлен в Telegram')
    } catch {
      toast.error('Не удалось отправить код')
    } finally {
      setLoading(false)
    }
  }

  async function submitEmail({ email }: EmailForm) {
    setLoading(true)
    try {
      await authApi.requestOtp(email)
      setIdentifier(email)
      setStep('otp')
      toast.success('Код отправлен в Telegram')
    } catch {
      toast.error('Не удалось отправить код')
    } finally {
      setLoading(false)
    }
  }

  async function submitOtp({ code }: OtpForm) {
    setLoading(true)
    try {
      const res = await authApi.verifyOtp(identifier, code)
      const tokens = res.data.data!
      setTokens(tokens.accessToken, tokens.refreshToken)
      const meRes = await authApi.whoami()
      setUser(meRes.data.data!)
      router.replace(from)
      toast.success('Вы вошли!')
    } catch {
      toast.error('Неверный код')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 flex items-center justify-center px-4 bg-background overflow-hidden">

      {/* Кнопка назад — всегда вверху слева */}
      <button
        onClick={() => router.back()}
        className="absolute top-4 left-4 flex h-9 w-9 items-center justify-center rounded-xl hover:bg-muted transition-colors text-muted-foreground"
        aria-label="Назад"
      >
        <ChevronLeft size={20} />
      </button>

      <div className="w-full max-w-sm">

        {/* Карточка */}
        <div className="rounded-3xl bg-card border shadow-xl p-7 space-y-5">

          {/* Заголовок */}
          {step === 'identifier' ? (
            <div className="text-center space-y-1">
              <p className="flex items-center justify-center gap-2 text-2xl font-bold tracking-tight">
                <span className="text-primary">Qlee</span>
                <span className="inline-flex items-center rounded-lg bg-primary px-2 py-0.5 text-lg font-bold leading-tight text-primary-foreground">
                  ID
                </span>
              </p>
              <p className="text-sm text-muted-foreground">Войдите, чтобы продолжить</p>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <button
                onClick={() => { setStep('identifier'); otpForm.reset() }}
                className="flex h-8 w-8 items-center justify-center rounded-xl hover:bg-muted transition-colors text-muted-foreground"
              >
                <ChevronLeft size={18} />
              </button>
              <p className="font-semibold">Введите код</p>
            </div>
          )}

          {/* ── OTP ──────────────────────────────────────────────── */}
          {step === 'otp' && (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Мы отправили 4-значный код в Telegram для{' '}
                <span className="font-medium text-foreground">{identifier}</span>
              </p>
              <form onSubmit={otpForm.handleSubmit(submitOtp)} className="space-y-3">
                <Input
                  placeholder="0000"
                  maxLength={4}
                  inputMode="numeric"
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

          {/* ── Identifier ───────────────────────────────────────── */}
          {step === 'identifier' && (
            <div className="space-y-4">

              {/* Табы */}
              <div className="flex rounded-2xl bg-muted p-1 gap-1">
                {(['phone', 'email'] as Mode[]).map((m) => (
                  <button
                    key={m}
                    onClick={() => switchMode(m)}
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
                <div className="relative" ref={pickerRef}>
                  <div
                    className={cn(
                      'flex items-center h-12 rounded-2xl bg-muted/40 border transition-shadow cursor-text',
                      pickerOpen ? 'ring-2 ring-ring' : 'focus-within:ring-2 focus-within:ring-ring'
                    )}
                  >
                    {/* Кнопка страны */}
                    <button
                      type="button"
                      onClick={() => setPickerOpen((v) => !v)}
                      className="flex items-center gap-1 pl-3 pr-2.5 h-full border-r border-border shrink-0 hover:opacity-70 transition-opacity"
                    >
                      {country ? (
                        <span className="text-lg leading-none">{country.flag}</span>
                      ) : (
                        <Globe size={18} className="text-muted-foreground" />
                      )}
                      <ChevronDown
                        size={13}
                        className={cn(
                          'text-muted-foreground transition-transform',
                          pickerOpen && 'rotate-180'
                        )}
                      />
                    </button>

                    {/* Код страны */}
                    {country && (
                      <span className="pl-2.5 text-sm font-semibold text-foreground shrink-0">
                        {country.dialCode}
                      </span>
                    )}

                    {/* Masked input */}
                    <div className="relative flex-1 h-full flex items-center px-3">
                      <div className="absolute inset-0 flex items-center pointer-events-none select-none px-3">
                        {!country && !digits ? (
                          <span className="text-sm font-medium tracking-wide text-muted-foreground/40">
                            +000 000 000 000
                          </span>
                        ) : (
                          <>
                            <span className="text-sm font-medium tracking-wide text-foreground">{filled}</span>
                            <span className="text-sm font-medium tracking-wide text-muted-foreground/40">{ghost}</span>
                          </>
                        )}
                      </div>
                      <input
                        type="tel"
                        inputMode="numeric"
                        autoFocus
                        value={filled}
                        onChange={handlePhoneInput}
                        className="relative w-full h-full bg-transparent outline-none text-sm font-medium tracking-wide"
                        style={{ color: 'transparent', caretColor: 'var(--foreground)' }}
                      />
                    </div>

                    {/* Очистить */}
                    {(digits.length > 0 || country) && (
                      <button
                        type="button"
                        onClick={clearPhone}
                        className="mr-3 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-muted-foreground/20 hover:bg-muted-foreground/30 transition-colors"
                      >
                        <X size={11} />
                      </button>
                    )}
                  </div>

                  {/* Выпадающий список стран */}
                  {pickerOpen && (
                    <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-50 rounded-2xl border bg-card shadow-xl overflow-hidden">
                      {/* Поиск */}
                      <div className="p-2 border-b bg-card">
                        <div className="relative">
                          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                          <input
                            ref={pickerSearchRef}
                            value={pickerQuery}
                            onChange={(e) => setPickerQuery(e.target.value)}
                            placeholder="Поиск страны..."
                            className="w-full h-9 rounded-xl bg-muted/50 pl-8 pr-3 text-sm outline-none focus:ring-1 focus:ring-ring"
                          />
                        </div>
                      </div>
                      {/* Список */}
                      <div className="max-h-56 overflow-y-auto py-1">
                        {filteredCountries.length === 0 ? (
                          <p className="py-6 text-center text-xs text-muted-foreground">Не найдено</p>
                        ) : (
                          filteredCountries.map((c) => (
                            <button
                              key={c.iso}
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => {
                                setCountry(c)
                                setDigits((prev) => prev.slice(0, c.digits))
                                setPickerOpen(false)
                              }}
                              className={cn(
                                'flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm hover:bg-muted transition-colors',
                                country?.iso === c.iso && 'bg-primary/10 text-primary'
                              )}
                            >
                              <span className="text-base leading-none w-6 shrink-0">{c.flag}</span>
                              <span className="flex-1 truncate">{c.name}</span>
                              <span className="text-xs text-muted-foreground shrink-0">{c.dialCode}</span>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Поле email */}
              {mode === 'email' && (
                <form id="email-form" onSubmit={emailForm.handleSubmit(submitEmail)}>
                  <Input
                    type="email"
                    placeholder="you@example.com"
                    className="h-12 rounded-2xl bg-muted/40 border-0 focus-visible:ring-1 text-sm"
                    autoFocus
                    {...emailForm.register('email')}
                  />
                  {emailForm.formState.errors.email && (
                    <p className="text-destructive text-xs mt-1.5">
                      {emailForm.formState.errors.email.message}
                    </p>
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
                {[
                  { label: 'Google', icon: 'G', color: 'text-red-500' },
                  { label: 'Apple', icon: '', color: 'text-foreground' },
                ].map(({ label, icon, color }) => (
                  <button
                    key={label}
                    disabled
                    title={`${label} — скоро`}
                    className="flex h-11 w-11 items-center justify-center rounded-2xl border bg-muted/40 opacity-40 cursor-not-allowed"
                  >
                    <span className={cn('text-lg font-bold', color)}>{icon}</span>
                  </button>
                ))}
              </div>

              {/* Кнопка «Далее» */}
              <Button
                className="w-full rounded-2xl h-12 text-base font-semibold"
                disabled={
                  loading ||
                  (mode === 'phone' && !phoneReady)
                }
                onClick={mode === 'phone' ? submitPhone : undefined}
                type={mode === 'email' ? 'submit' : 'button'}
                form={mode === 'email' ? 'email-form' : undefined}
              >
                {loading ? 'Отправляем...' : 'Далее'}
              </Button>
            </div>
          )}
        </div>

        {/* Ссылка на регистрацию */}
        <p className="mt-5 text-center text-sm text-muted-foreground">
          Нет аккаунта?{' '}
          <span className="text-primary font-medium cursor-pointer hover:underline">
            Зарегистрироваться
          </span>
        </p>
      </div>
    </div>
  )
}

export default function AuthPage() {
  return (
    <Suspense>
      <AuthInner />
    </Suspense>
  )
}
