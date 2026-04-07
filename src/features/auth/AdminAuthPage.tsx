'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { ChevronLeft, LogOut, ShieldX, Loader2 } from 'lucide-react'
import { authApi } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'

type Step = 'phone' | 'otp' | 'role-check'
type RoleResult = 'loading' | 'allowed' | 'denied'

interface AdminAuthPageProps { returnTo: string }

function formatPhone(d: string): string {
  if (d.length <= 3) return d
  if (d.length <= 6) return `(${d.slice(0,3)}) ${d.slice(3)}`
  if (d.length <= 8) return `(${d.slice(0,3)}) ${d.slice(3,6)}-${d.slice(6)}`
  return `(${d.slice(0,3)}) ${d.slice(3,6)}-${d.slice(6,8)}-${d.slice(8,10)}`
}

function extractError(err: unknown, fb: string): string {
  const e = err as { response?: { data?: { message?: string; error?: string } } }
  return e?.response?.data?.message ?? e?.response?.data?.error ?? fb
}

export function AdminAuthPage({ returnTo }: AdminAuthPageProps) {
  const router = useRouter()
  const { setTokens, setUser, logout } = useAuthStore()
  const [step, setStep] = useState<Step>('phone')
  const [digits, setDigits] = useState('')
  const [loading, setLoading] = useState(false)
  const [otpValues, setOtpValues] = useState(['','','','','',''])
  const [roleResult, setRoleResult] = useState<RoleResult>('loading')
  const [resendTimer, setResendTimer] = useState(0)
  const otpRefs = useRef<(HTMLInputElement | null)[]>([])
  const fullPhone = `+7${digits}`

  useEffect(() => { if (resendTimer > 0) { const t = setTimeout(() => setResendTimer(r => r - 1), 1000); return () => clearTimeout(t) } }, [resendTimer])

  async function requestOtp() {
    if (digits.length < 10) return; setLoading(true)
    try { await authApi.requestPhoneOtp(fullPhone); setStep('otp'); setResendTimer(60); toast.success('Код отправлен') }
    catch (err) { toast.error(extractError(err, 'Ошибка')) } finally { setLoading(false) }
  }

  function otpDigit(i: number, v: string) {
    if (!/^\d?$/.test(v)) return
    const n = [...otpValues]; n[i] = v; setOtpValues(n)
    if (v && i < 5) otpRefs.current[i+1]?.focus()
    if (v && i === 5) { const c = n.join(''); if (c.length === 6) verifyOtp(c) }
  }
  function otpKey(i: number, e: React.KeyboardEvent) { if (e.key === 'Backspace' && !otpValues[i] && i > 0) otpRefs.current[i-1]?.focus() }
  function otpPaste(e: React.ClipboardEvent) { e.preventDefault(); const p = e.clipboardData.getData('text').replace(/\D/g,'').slice(0,6); if (p.length===6) { setOtpValues(p.split('')); otpRefs.current[5]?.focus(); verifyOtp(p) } }

  const verifyOtp = useCallback(async (code: string) => {
    setLoading(true)
    try {
      const res = await authApi.verifyPhoneOtp(fullPhone, code)
      const tokens = res.data.data!
      // Temporarily store tokens so whoami interceptor works
      setTokens(tokens.accessToken, tokens.refreshToken)
      const me = await authApi.whoami()
      const user = me.data.data!
      setStep('role-check')
      if (['ADMIN','SUPER_ADMIN'].includes(user.role)) {
        setUser(user)
        setRoleResult('allowed'); router.replace(returnTo); toast.success('Вы вошли!')
      } else {
        // Role denied — immediately clear tokens
        logout()
        setRoleResult('denied')
      }
    } catch (err) { toast.error(extractError(err, 'Неверный код')); setOtpValues(['','','','','','']); otpRefs.current[0]?.focus() }
    finally { setLoading(false) }
  }, [fullPhone]) // eslint-disable-line react-hooks/exhaustive-deps

  function doLogout() { logout(); setStep('phone'); setDigits(''); setOtpValues(['','','','','','']); setRoleResult('loading') }
  async function resend() { if (resendTimer > 0) return; try { await authApi.requestPhoneOtp(fullPhone); setResendTimer(60); toast.success('Код отправлен') } catch { toast.error('Ошибка') } }

  return (
    <div className="fixed inset-0 overflow-y-auto bg-[#fafafa]">
      <div className="fixed inset-x-0 top-0 h-[3px] bg-foreground" />
      <div className="flex min-h-full items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 text-center">
            <h1 className="font-display text-[32px] font-bold tracking-tight text-foreground">Qleex</h1>
            <p className="mt-1 text-[12px] font-medium uppercase tracking-[0.2em] text-text-muted">Администрирование</p>
          </div>

          <div className="rounded-xl border border-border-rest bg-white p-7 shadow-sm">
            {step === 'phone' && (
              <div className="space-y-5">
                <div>
                  <label className="mb-1.5 block text-[13px] font-medium text-foreground">Телефон</label>
                  <div className="flex items-center gap-2 rounded-lg border border-border-rest bg-white px-4 py-3">
                    <span className="shrink-0 text-[15px] font-medium text-text-muted">+7</span>
                    <input type="tel" inputMode="numeric" value={formatPhone(digits)} onChange={e => setDigits(e.target.value.replace(/\D/g,'').slice(0,10))}
                      onKeyDown={e => { if (e.key === 'Enter') requestOtp() }} placeholder="(900) 123-45-67"
                      className="flex-1 bg-transparent text-[15px] text-foreground placeholder:text-text-placeholder outline-none" autoFocus />
                  </div>
                </div>
                <button onClick={requestOtp} disabled={digits.length < 10 || loading}
                  className="w-full rounded-lg bg-foreground py-3 text-[15px] font-bold text-white hover:bg-foreground/90 disabled:opacity-40">
                  {loading ? <Loader2 size={18} className="mx-auto animate-spin" /> : 'Войти'}
                </button>
              </div>
            )}

            {step === 'otp' && (
              <div className="space-y-5">
                <button onClick={() => { setStep('phone'); setOtpValues(['','','','','','']) }} className="flex items-center gap-1 text-[13px] text-text-muted hover:text-foreground"><ChevronLeft size={16} /> Назад</button>
                <div className="text-center">
                  <h2 className="text-[18px] font-semibold text-foreground">Код подтверждения</h2>
                  <p className="mt-1 text-[14px] text-text-muted">+7 {formatPhone(digits)}</p>
                </div>
                <div className="flex justify-center gap-2" onPaste={otpPaste}>
                  {otpValues.map((v, i) => (
                    <input key={i} ref={el => { otpRefs.current[i] = el }} type="text" inputMode="numeric" maxLength={1} value={v}
                      onChange={e => otpDigit(i, e.target.value)} onKeyDown={e => otpKey(i, e)} autoFocus={i === 0}
                      className="h-12 w-10 rounded-lg border border-border-rest text-center text-[18px] font-bold text-foreground outline-none focus:border-foreground focus:ring-1 focus:ring-foreground/20" />
                  ))}
                </div>
                {loading && <div className="flex justify-center"><Loader2 size={18} className="animate-spin text-text-muted" /></div>}
                <div className="text-center">{resendTimer > 0 ? <p className="text-[13px] text-text-placeholder">Повторно через {resendTimer} сек</p> : <button onClick={resend} className="text-[13px] text-text-muted underline hover:text-foreground">Отправить заново</button>}</div>
              </div>
            )}

            {step === 'role-check' && roleResult === 'denied' && (
              <div className="flex flex-col items-center text-center py-4 space-y-5">
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-state-error/10"><ShieldX size={24} className="text-state-error" /></div>
                <div><h2 className="text-[18px] font-semibold text-foreground">Доступ запрещён</h2><p className="mt-2 text-[14px] text-text-muted">Только для администраторов.</p></div>
                <button onClick={doLogout} className="flex w-full items-center justify-center gap-2 rounded-lg border border-border-rest py-2.5 text-[14px] font-medium text-text-secondary hover:bg-surface-tinted"><LogOut size={16} /> Выйти</button>
              </div>
            )}
            {step === 'role-check' && roleResult === 'loading' && <div className="flex items-center justify-center py-8"><div className="h-6 w-6 animate-spin rounded-full border-2 border-border-rest border-t-foreground" /></div>}
          </div>
          <p className="mt-6 text-center text-[11px] text-text-placeholder">Доступ только для администраторов</p>
        </div>
      </div>
    </div>
  )
}
