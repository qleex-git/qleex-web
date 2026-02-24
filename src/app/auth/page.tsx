'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { authApi } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'
import { ChevronLeft, X } from 'lucide-react'

type Step = 'phone' | 'email' | 'otp'

// Строит две части отображения маски: заполненную (чёрная) и пустую (серая)
// Маска: (000) 000-00-00
function buildMask(digits: string): { filled: string; ghost: string } {
  const MASK = '(000) 000-00-00'
  let di = 0
  let filled = ''
  let ghost = ''
  let switched = false

  for (const ch of MASK) {
    if (ch === '0') {
      if (di < digits.length) {
        filled += digits[di++]
      } else {
        switched = true
        ghost += '0'
      }
    } else {
      if (switched) ghost += ch
      else filled += ch
    }
  }
  return { filled, ghost }
}

// Значение input = заполненная часть маски (для правильного положения курсора)
function maskValue(digits: string): string {
  return buildMask(digits).filled
}

const phoneSchema = z.object({
  phone: z.string().refine((v) => v.length === 10, 'Введите 10 цифр номера'),
})
const emailSchema = z.object({
  email: z.string().email('Введите корректный email'),
})
const otpSchema = z.object({
  code: z.string().length(4, 'Код из 4 цифр'),
})

type PhoneForm = z.infer<typeof phoneSchema>
type EmailForm = z.infer<typeof emailSchema>
type OtpForm = z.infer<typeof otpSchema>

const COUNTRY = { flag: '🇷🇺', code: '+7' }

export default function AuthPage() {
  const [step, setStep] = useState<Step>('phone')
  const [identifier, setIdentifier] = useState('')
  const [loading, setLoading] = useState(false)
  const [digits, setDigits] = useState('')
  const { setTokens, setUser } = useAuthStore()
  const router = useRouter()

  const phoneForm = useForm<PhoneForm>({ resolver: zodResolver(phoneSchema) })
  const emailForm = useForm<EmailForm>({ resolver: zodResolver(emailSchema) })
  const otpForm = useForm<OtpForm>({ resolver: zodResolver(otpSchema) })

  function handlePhoneInput(e: React.ChangeEvent<HTMLInputElement>) {
    // Извлекаем только цифры из сформированного значения input
    const raw = e.target.value.replace(/\D/g, '').slice(0, 10)
    setDigits(raw)
    phoneForm.setValue('phone', raw, { shouldValidate: phoneForm.formState.isSubmitted })
  }

  function clearPhone() {
    setDigits('')
    phoneForm.setValue('phone', '')
  }

  async function submitPhone({ phone }: PhoneForm) {
    const fullPhone = `${COUNTRY.code}${phone}`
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

  const { filled, ghost } = buildMask(digits)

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

  /* ── Phone step (default) ─────────────────────────────────────────── */
  return (
    <div className="mx-auto max-w-lg px-4 pt-8">
      <h1 className="text-2xl font-bold mb-1">Вход в Qlee</h1>
      <p className="text-muted-foreground text-sm mb-6">
        Введите номер — пришлём код в Telegram
      </p>

      <form onSubmit={phoneForm.handleSubmit(submitPhone)} className="space-y-4">
        {/* Единое поле с маской */}
        <div
          className="flex items-center gap-0 h-14 rounded-2xl border border-input bg-background px-3 focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-0 transition-shadow cursor-text"
        >
          {/* Флаг + код страны (задел под выбор страны) */}
          <button
            type="button"
            className="flex items-center gap-1.5 pr-3 border-r border-input shrink-0 h-full"
          >
            <span className="text-lg leading-none">{COUNTRY.flag}</span>
            <span className="text-sm font-semibold">{COUNTRY.code}</span>
          </button>

          {/* Masked input область */}
          <div className="relative flex-1 h-full flex items-center pl-3">
            {/* Визуальный слой: заполненная часть + серый ghost */}
            <div className="absolute inset-0 flex items-center pointer-events-none select-none pl-3">
              <span className="text-base font-medium tracking-wide text-foreground">{filled}</span>
              <span className="text-base font-medium tracking-wide text-muted-foreground/40">{ghost}</span>
            </div>

            {/* Прозрачный input — перехватывает ввод, курсор остаётся видимым */}
            <input
              type="tel"
              inputMode="numeric"
              autoFocus
              value={maskValue(digits)}
              onChange={handlePhoneInput}
              className="relative w-full h-full bg-transparent outline-none text-base font-medium tracking-wide"
              style={{ color: 'transparent', caretColor: 'var(--foreground)' }}
            />
          </div>

          {/* Кнопка очистки */}
          {digits.length > 0 && (
            <button
              type="button"
              onClick={clearPhone}
              className="ml-2 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground hover:bg-muted/80 transition-colors"
            >
              <X size={12} />
            </button>
          )}
        </div>

        {phoneForm.formState.errors.phone && (
          <p className="text-destructive text-xs -mt-2">
            {phoneForm.formState.errors.phone.message}
          </p>
        )}

        <Button
          type="submit"
          size="lg"
          className="w-full rounded-2xl h-14 text-base font-semibold"
          disabled={loading}
        >
          {loading ? 'Отправляем...' : 'Получить код'}
        </Button>
      </form>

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
    </div>
  )
}
