'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { authApi } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'
import { ChevronLeft } from 'lucide-react'

type Step = 'identifier' | 'otp'

const identifierSchema = z.object({
  identifier: z
    .string()
    .min(1, 'Введите телефон или email')
    .refine(
      (v) => /^\+?[\d\s\-()]{7,}$/.test(v) || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
      'Введите корректный телефон или email'
    ),
})

const otpSchema = z.object({
  code: z.string().length(4, 'Код из 4 цифр'),
})

type IdentifierForm = z.infer<typeof identifierSchema>
type OtpForm = z.infer<typeof otpSchema>

export default function AuthPage() {
  const [step, setStep] = useState<Step>('identifier')
  const [identifier, setIdentifier] = useState('')
  const [loading, setLoading] = useState(false)
  const { setTokens, setUser } = useAuthStore()
  const router = useRouter()

  const identifierForm = useForm<IdentifierForm>({
    resolver: zodResolver(identifierSchema),
  })
  const otpForm = useForm<OtpForm>({
    resolver: zodResolver(otpSchema),
  })

  async function onIdentifierSubmit({ identifier: id }: IdentifierForm) {
    setLoading(true)
    try {
      await authApi.requestOtp(id)
      setIdentifier(id)
      setStep('otp')
      toast.success('Код отправлен в Telegram')
    } catch {
      toast.error('Не удалось отправить код. Попробуйте позже.')
    } finally {
      setLoading(false)
    }
  }

  async function onOtpSubmit({ code }: OtpForm) {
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

  return (
    <div className="mx-auto max-w-lg px-4 pt-8">
      {step === 'identifier' ? (
        <>
          <h1 className="text-2xl font-bold mb-1">Вход в Qlee</h1>
          <p className="text-muted-foreground text-sm mb-6">
            Введите телефон или email — пришлём код в Telegram
          </p>

          <form onSubmit={identifierForm.handleSubmit(onIdentifierSubmit)} className="space-y-4">
            <div>
              <Label htmlFor="identifier">Телефон или email</Label>
              <Input
                id="identifier"
                placeholder="+7 900 000 00 00 или you@email.com"
                className="mt-1 h-12 rounded-xl"
                autoFocus
                {...identifierForm.register('identifier')}
              />
              {identifierForm.formState.errors.identifier && (
                <p className="text-destructive text-xs mt-1">
                  {identifierForm.formState.errors.identifier.message}
                </p>
              )}
            </div>

            <Button
              type="submit"
              size="lg"
              className="w-full rounded-2xl h-14 text-base font-semibold"
              disabled={loading}
            >
              {loading ? 'Отправляем...' : 'Получить код'}
            </Button>
          </form>

          {/* Заглушки для будущих провайдеров */}
          <div className="mt-6">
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
        </>
      ) : (
        <>
          <button
            onClick={() => setStep('identifier')}
            className="mb-4 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ChevronLeft size={16} /> Назад
          </button>

          <h1 className="text-2xl font-bold mb-1">Введите код</h1>
          <p className="text-muted-foreground text-sm mb-6">
            Мы отправили 4-значный код в ваш Telegram для{' '}
            <span className="font-medium text-foreground">{identifier}</span>
          </p>

          <form onSubmit={otpForm.handleSubmit(onOtpSubmit)} className="space-y-4">
            <div>
              <Label htmlFor="code">Код из Telegram</Label>
              <Input
                id="code"
                placeholder="0000"
                maxLength={4}
                inputMode="numeric"
                className="mt-1 h-14 rounded-xl text-center text-2xl tracking-[0.5em] font-mono"
                autoFocus
                {...otpForm.register('code')}
              />
              {otpForm.formState.errors.code && (
                <p className="text-destructive text-xs mt-1">
                  {otpForm.formState.errors.code.message}
                </p>
              )}
            </div>

            <Button
              type="submit"
              size="lg"
              className="w-full rounded-2xl h-14 text-base font-semibold"
              disabled={loading}
            >
              {loading ? 'Проверяем...' : 'Войти'}
            </Button>
          </form>
        </>
      )}
    </div>
  )
}
