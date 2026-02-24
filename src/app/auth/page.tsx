'use client'

import { useState, useMemo } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { authApi } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'
import { ChevronLeft, ChevronDown, Globe, X } from 'lucide-react'
import { CountrySheet } from '@/components/auth/CountrySheet'
import {
  getAllCountries,
  buildPhoneMask,
  detectCountryFromDigits,
} from '@/lib/phone-countries'
import type { PhoneCountry } from '@/lib/phone-countries'

type Step = 'phone' | 'email' | 'otp'

const emailSchema = z.object({
  email: z.string().email('Введите корректный email'),
})
const otpSchema = z.object({
  code: z.string().length(4, 'Код из 4 цифр'),
})
type EmailForm = z.infer<typeof emailSchema>
type OtpForm = z.infer<typeof otpSchema>

// Начальное состояние: страна не выбрана (globe)
const NO_COUNTRY = null

export default function AuthPage() {
  const [step, setStep] = useState<Step>('phone')
  const [identifier, setIdentifier] = useState('')
  const [loading, setLoading] = useState(false)

  // Страна: null = не выбрана (globe), иначе — выбранная страна
  const [country, setCountry] = useState<PhoneCountry | null>(NO_COUNTRY)
  // Введённые цифры (только цифры, без кода страны)
  const [digits, setDigits] = useState('')
  const [pickerOpen, setPickerOpen] = useState(false)

  const { setTokens, setUser } = useAuthStore()
  const router = useRouter()

  const emailForm = useForm<EmailForm>({ resolver: zodResolver(emailSchema) })
  const otpForm = useForm<OtpForm>({ resolver: zodResolver(otpSchema) })

  // Маска текущей страны
  const mask = country?.mask ?? '000000000000000'

  // Отображаемые части: заполненная (чёрная) + ghost (серая)
  const { filled, ghost } = useMemo(
    () => buildPhoneMask(digits, mask),
    [digits, mask]
  )

  // Максимальное кол-во цифр для страны
  const maxDigits = country?.digits ?? 15

  function handlePhoneInput(e: React.ChangeEvent<HTMLInputElement>) {
    // Только цифры из введённого значения (input содержит filled-часть маски)
    const raw = e.target.value.replace(/\D/g, '').slice(0, maxDigits)
    setDigits(raw)

    // Авто-определение страны, если страна ещё не выбрана
    if (!country && raw.length >= 1) {
      const detected = detectCountryFromDigits(raw)
      if (detected) {
        // При автоопределении убираем код страны из цифр
        const codeDigits = detected.dialCode.slice(1) // без '+'
        const localDigits = raw.startsWith(codeDigits)
          ? raw.slice(codeDigits.length)
          : raw
        setCountry(detected)
        setDigits(localDigits.slice(0, detected.digits))
      }
    }
  }

  function handleSelectCountry(c: PhoneCountry) {
    setCountry(c)
    setDigits((prev) => prev.slice(0, c.digits))
  }

  function clearPhone() {
    setDigits('')
    if (country) setCountry(null) // сбрасываем и страну — обратно на globe
  }

  async function submitPhone() {
    if (!country) { toast.error('Выберите страну'); return }
    const len = country.digits
    if (digits.length < len) {
      toast.error(`Введите ${len} цифр номера`)
      return
    }
    const fullPhone = `${country.dialCode}${digits}`
    setLoading(true)
    try {
      await authApi.requestOtp(fullPhone)
      setIdentifier(fullPhone)
      setStep('otp')
      toast.success('Код отправлен в Telegram')
    } catch {
      toast.error('Не удалось отправить код. Попробуйте позже.')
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
      toast.error('Не удалось отправить код. Попробуйте позже.')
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
      router.push('/')
      toast.success('Вы вошли!')
    } catch {
      toast.error('Неверный код. Попробуйте снова.')
    } finally {
      setLoading(false)
    }
  }

  /* ── OTP step ─────────────────────────────────────────────────────── */
  if (step === 'otp') {
    return (
      <div className="mx-auto max-w-lg px-4 pt-8">
        <button
          onClick={() => setStep('phone')}
          className="mb-4 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft size={16} /> Назад
        </button>
        <h1 className="text-2xl font-bold mb-1">Введите код</h1>
        <p className="text-muted-foreground text-sm mb-6">
          Мы отправили 4-значный код в ваш Telegram для{' '}
          <span className="font-medium text-foreground">{identifier}</span>
        </p>
        <form onSubmit={otpForm.handleSubmit(submitOtp)} className="space-y-4">
          <Input
            placeholder="0000"
            maxLength={4}
            inputMode="numeric"
            className="h-14 rounded-xl text-center text-2xl tracking-[0.5em] font-mono"
            autoFocus
            {...otpForm.register('code')}
          />
          {otpForm.formState.errors.code && (
            <p className="text-destructive text-xs">{otpForm.formState.errors.code.message}</p>
          )}
          <Button type="submit" size="lg" className="w-full rounded-2xl h-14 text-base font-semibold" disabled={loading}>
            {loading ? 'Проверяем...' : 'Войти'}
          </Button>
        </form>
      </div>
    )
  }

  /* ── Email step ───────────────────────────────────────────────────── */
  if (step === 'email') {
    return (
      <div className="mx-auto max-w-lg px-4 pt-8">
        <button
          onClick={() => setStep('phone')}
          className="mb-4 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft size={16} /> Назад
        </button>
        <h1 className="text-2xl font-bold mb-1">Вход по email</h1>
        <p className="text-muted-foreground text-sm mb-6">
          Пришлём одноразовый код в ваш Telegram, привязанный к этому email
        </p>
        <form onSubmit={emailForm.handleSubmit(submitEmail)} className="space-y-4">
          <Input
            type="email"
            placeholder="you@example.com"
            className="h-12 rounded-xl"
            autoFocus
            {...emailForm.register('email')}
          />
          {emailForm.formState.errors.email && (
            <p className="text-destructive text-xs">{emailForm.formState.errors.email.message}</p>
          )}
          <Button type="submit" size="lg" className="w-full rounded-2xl h-14 text-base font-semibold" disabled={loading}>
            {loading ? 'Отправляем...' : 'Получить код'}
          </Button>
        </form>
      </div>
    )
  }

  /* ── Phone step ───────────────────────────────────────────────────── */
  return (
    <div className="mx-auto max-w-lg px-4 pt-8">
      <h1 className="text-2xl font-bold mb-1">Вход в Qlee</h1>
      <p className="text-muted-foreground text-sm mb-6">
        Введите номер — пришлём код в Telegram
      </p>

      <div className="space-y-4">
        {/* Поле телефона */}
        <div className="flex items-center h-14 rounded-2xl border border-input bg-background px-3 gap-0 focus-within:ring-2 focus-within:ring-ring transition-shadow cursor-text">

          {/* Кнопка страны */}
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="flex items-center gap-1.5 pr-3 border-r border-input shrink-0 h-full hover:opacity-70 transition-opacity"
          >
            {country ? (
              <>
                <span className="text-xl leading-none">{country.flag}</span>
                <span className="text-sm font-semibold text-foreground">{country.dialCode}</span>
              </>
            ) : (
              <>
                <Globe size={20} className="text-muted-foreground" />
                <span className="text-sm font-semibold text-muted-foreground">+___</span>
              </>
            )}
            <ChevronDown size={13} className="text-muted-foreground ml-0.5" />
          </button>

          {/* Masked input область */}
          <div className="relative flex-1 h-full flex items-center pl-3">
            {/* Визуальный слой */}
            <div className="absolute inset-0 flex items-center pointer-events-none select-none pl-3">
              <span className="text-base font-medium tracking-wide text-foreground">
                {filled}
              </span>
              <span className="text-base font-medium tracking-wide text-muted-foreground/40">
                {ghost}
              </span>
            </div>

            {/* Прозрачный input — ловит ввод и курсор */}
            <input
              type="tel"
              inputMode="numeric"
              autoFocus
              value={filled}
              onChange={handlePhoneInput}
              className="relative w-full h-full bg-transparent outline-none text-base font-medium tracking-wide"
              style={{ color: 'transparent', caretColor: 'var(--foreground)' }}
              placeholder=""
            />
          </div>

          {/* Кнопка очистки */}
          {(digits.length > 0 || country) && (
            <button
              type="button"
              onClick={clearPhone}
              className="ml-2 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground hover:bg-muted/80 transition-colors"
            >
              <X size={12} />
            </button>
          )}
        </div>

        <Button
          size="lg"
          className="w-full rounded-2xl h-14 text-base font-semibold"
          disabled={loading || !country || digits.length < maxDigits}
          onClick={submitPhone}
        >
          {loading ? 'Отправляем...' : 'Получить код'}
        </Button>
      </div>

      {/* Email login */}
      <Button
        variant="ghost"
        className="mt-3 w-full rounded-2xl h-12 text-sm text-muted-foreground"
        onClick={() => setStep('email')}
      >
        Войти по email
      </Button>

      {/* Future providers */}
      <div className="mt-4">
        <div className="relative flex items-center">
          <div className="flex-1 border-t" />
          <span className="px-3 text-xs text-muted-foreground">или войти через</span>
          <div className="flex-1 border-t" />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 opacity-40 pointer-events-none">
          <Button variant="outline" className="rounded-xl h-11" disabled>Google</Button>
          <Button variant="outline" className="rounded-xl h-11" disabled>Apple</Button>
        </div>
        <p className="text-center text-xs text-muted-foreground mt-2">Скоро</p>
      </div>

      {/* Country picker sheet */}
      <CountrySheet
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        selected={country}
        onSelect={handleSelectCountry}
      />
    </div>
  )
}
