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
import { ChevronLeft, ChevronDown } from 'lucide-react'

type Step = 'phone' | 'email' | 'otp'

// Форматирует до 10 цифр в вид (XXX) XXX-XX-XX
function formatPhone(digits: string): string {
  const d = digits.slice(0, 10)
  if (d.length === 0) return ''
  if (d.length <= 3) return `(${d}`
  if (d.length <= 6) return `(${d.slice(0, 3)}) ${d.slice(3)}`
  if (d.length <= 8) return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6, 8)}-${d.slice(8)}`
}

const phoneSchema = z.object({
  phone: z.string().refine((v) => /^\d{10}$/.test(v), 'Введите 10 цифр номера'),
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
  const [phoneDisplay, setPhoneDisplay] = useState('')
  const { setTokens, setUser } = useAuthStore()
  const router = useRouter()

  const phoneForm = useForm<PhoneForm>({ resolver: zodResolver(phoneSchema) })
  const emailForm = useForm<EmailForm>({ resolver: zodResolver(emailSchema) })
  const otpForm = useForm<OtpForm>({ resolver: zodResolver(otpSchema) })

  // Перехватываем ввод: пропускаем только цифры, форматируем налету
  function handlePhoneInput(e: React.ChangeEvent<HTMLInputElement>) {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 10)
    setPhoneDisplay(formatPhone(digits))
    phoneForm.setValue('phone', digits, { shouldValidate: phoneForm.formState.isSubmitted })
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
          <Button
            type="submit"
            size="lg"
            className="w-full rounded-2xl h-14 text-base font-semibold"
            disabled={loading}
          >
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
          <Button
            type="submit"
            size="lg"
            className="w-full rounded-2xl h-14 text-base font-semibold"
            disabled={loading}
          >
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
        <div className="flex gap-2">
          {/* Country code button — задел под будущий выбор страны */}
          <button
            type="button"
            className="flex items-center gap-1.5 h-12 px-3 rounded-xl border border-input bg-background text-sm font-medium hover:bg-muted transition-colors shrink-0"
          >
            <span className="text-base">{COUNTRY.flag}</span>
            <span>{COUNTRY.code}</span>
            <ChevronDown size={14} className="text-muted-foreground" />
          </button>

          {/* Поле телефона: только цифры, с живым форматированием */}
          <Input
            type="tel"
            inputMode="numeric"
            placeholder="(900) 000-00-00"
            className="h-12 rounded-xl flex-1 tracking-wide"
            autoFocus
            value={phoneDisplay}
            onChange={handlePhoneInput}
          />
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
