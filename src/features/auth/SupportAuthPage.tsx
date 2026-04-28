'use client'

import { useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { ChevronLeft, LogOut, ShieldX, HeadphonesIcon, Loader2 } from 'lucide-react'
import { authApi } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'
import { createSession } from '@/lib/auth-session'
import { extractError } from '@/app/auth/utils'
import { useOtpInput } from '@/hooks/useOtpInput'
import { useResendTimer } from '@/hooks/useResendTimer'
import { formatPhone } from '@/lib/format'
import { sanitizeReturnTo } from '@/lib/routes'

type Step = 'phone' | 'otp' | 'role-check'
type RoleResult = 'loading' | 'allowed' | 'denied'

interface SupportAuthPageProps { returnTo: string }

export function SupportAuthPage({ returnTo: rawReturnTo }: SupportAuthPageProps) {
  const router = useRouter()
  const { setTokens, setUser, logout } = useAuthStore()
  // Defense-in-depth: re-sanitise to avoid trust-boundary dependency on caller.
  const returnTo = sanitizeReturnTo(rawReturnTo, '/support', 'support')
  const [step, setStep] = useState<Step>('phone')
  const [digits, setDigits] = useState('')
  const [loading, setLoading] = useState(false)
  const [roleResult, setRoleResult] = useState<RoleResult>('loading')
  const resendTimer = useResendTimer()
  const fullPhone = `+7${digits}`

  const verifyOtp = useCallback(async (code: string) => {
    setLoading(true)
    try {
      const res = await authApi.verifyPhoneOtp(fullPhone, code)
      const tokens = res.data.data!
      // Store RT in HttpOnly cookie, AT in memory for whoami() call
      await createSession(tokens.refreshToken)
      setTokens(tokens.accessToken, tokens.refreshToken)
      const me = await authApi.whoami()
      const user = me.data.data!
      setStep('role-check')
      if (['SUPPORT','FINANCE','ADMIN','SUPER_ADMIN'].includes(user.role)) {
        setUser(user)
        setRoleResult('allowed'); router.replace(returnTo); toast.success('Вы вошли!')
      } else {
        // Role not allowed — immediately clear stored tokens
        logout()
        setRoleResult('denied')
      }
    } catch (err) { logout(); toast.error(extractError(err, 'Неверный код')); otp.reset() }
    finally { setLoading(false) }
  }, [fullPhone]) // eslint-disable-line react-hooks/exhaustive-deps

  const otp = useOtpInput(verifyOtp)

  async function requestOtp() {
    if (digits.length < 10) return; setLoading(true)
    try { await authApi.requestPhoneOtp(fullPhone); setStep('otp'); resendTimer.start(60); toast.success('Код отправлен') }
    catch (err) { toast.error(extractError(err, 'Ошибка')) } finally { setLoading(false) }
  }

  function doLogout() { logout(); setStep('phone'); setDigits(''); otp.reset(); setRoleResult('loading') }
  async function resend() { if (resendTimer.isActive) return; try { await authApi.requestPhoneOtp(fullPhone); resendTimer.start(60); toast.success('Код отправлен') } catch { toast.error('Ошибка') } }

  return (
    <div className="fixed inset-0 overflow-y-auto bg-surface-base">
      <div className="pointer-events-none fixed inset-x-0 top-0 h-72 -z-10"
        style={{ background: 'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(var(--raw-gold-rgb),0.06) 0%, transparent 70%)' }} />

      <div className="flex min-h-full items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex flex-col items-center text-center">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-tinted">
              <HeadphonesIcon size={24} className="text-primary" />
            </div>
            <h1 className="font-display text-[24px] font-semibold text-foreground">Qleex Support</h1>
            <p className="mt-1 text-[13px] text-text-muted">Панель поддержки</p>
          </div>

          <div className="rounded-2xl border border-border-rest bg-white p-7 shadow-sm">
            {step === 'phone' && (
              <div className="space-y-5">
                <div>
                  {/* eslint-disable-next-line jsx-a11y/label-has-for */}
                  <label htmlFor="support-phone-input" className="mb-1.5 block text-[13px] font-medium text-foreground">Телефон</label>
                  <div className="flex items-center gap-2 rounded-xl border border-border-rest bg-white px-4 py-3">
                    <span className="shrink-0 text-[15px] font-medium text-text-muted">+7</span>
                    <input id="support-phone-input" type="tel" inputMode="numeric" aria-label="Номер телефона" value={formatPhone(digits)} onChange={e => setDigits(e.target.value.replace(/\D/g,'').slice(0,10))}
                      onKeyDown={e => { if (e.key === 'Enter') requestOtp() }} placeholder="(900) 123-45-67"
                      className="flex-1 bg-transparent text-[15px] text-foreground placeholder:text-text-placeholder outline-none" autoFocus // eslint-disable-line jsx-a11y/no-autofocus
                      />
                  </div>
                </div>
                <button onClick={requestOtp} disabled={digits.length < 10 || loading}
                  className="w-full rounded-full bg-primary py-3 text-[15px] font-bold text-white shadow-[0_2px_8px_rgba(var(--raw-violet-rgb),0.2)] hover:bg-primary/90 disabled:opacity-40">
                  {loading ? <Loader2 size={18} className="mx-auto animate-spin" /> : 'Войти'}
                </button>
              </div>
            )}

            {step === 'otp' && (
              <div className="space-y-5">
                <button onClick={() => { setStep('phone'); otp.reset() }} className="flex items-center gap-1 text-[13px] text-text-muted hover:text-foreground"><ChevronLeft size={16} /> Назад</button>
                <div className="text-center">
                  <h2 className="font-display text-[18px] font-semibold text-foreground">Код подтверждения</h2>
                  <p className="mt-1 text-[14px] text-text-muted">+7 {formatPhone(digits)}</p>
                </div>
                <div className="flex justify-center gap-2" onPaste={otp.onPaste}>
                  {otp.values.map((v, i) => (
                    <input key={i} ref={el => { otp.refs.current[i] = el }} type="text" inputMode="numeric" maxLength={1} value={v} aria-label={`Цифра ${i + 1} кода подтверждения`}
                      onChange={e => otp.onChange(i, e.target.value)} onKeyDown={e => otp.onKeyDown(i, e)} autoFocus={i === 0} // eslint-disable-line jsx-a11y/no-autofocus
                      className="h-12 w-10 rounded-xl border border-border-rest text-center text-[18px] font-bold text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/20" />
                  ))}
                </div>
                {loading && <div className="flex justify-center"><Loader2 size={18} className="animate-spin text-text-muted" /></div>}
                <div className="text-center">{resendTimer.isActive ? <p className="text-[13px] text-text-placeholder">Повторно через {resendTimer.remaining} сек</p> : <button onClick={resend} className="text-[13px] text-primary underline hover:text-primary/80">Отправить заново</button>}</div>
              </div>
            )}

            {step === 'role-check' && roleResult === 'denied' && (
              <div className="flex flex-col items-center text-center py-4 space-y-5">
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-state-error/10"><ShieldX size={24} className="text-state-error" /></div>
                <div><h2 className="font-display text-[18px] font-semibold text-foreground">Доступ запрещён</h2><p className="mt-2 text-[14px] text-text-muted">Только для сотрудников поддержки.</p></div>
                <button onClick={doLogout} className="flex w-full items-center justify-center gap-2 rounded-full border border-border-rest py-2.5 text-[14px] font-medium text-text-secondary hover:bg-surface-tinted"><LogOut size={16} /> Выйти</button>
              </div>
            )}
            {step === 'role-check' && roleResult === 'loading' && <div className="flex items-center justify-center py-8"><div className="h-6 w-6 animate-spin rounded-full border-2 border-border-rest border-t-primary" /></div>}
          </div>
          <p className="mt-6 text-center text-[11px] text-text-placeholder">Доступ для сотрудников поддержки</p>
        </div>
      </div>
    </div>
  )
}
