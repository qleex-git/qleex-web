'use client'

import { useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { ChevronLeft, LogOut, ShieldX, Loader2, Mail, Phone } from 'lucide-react'
import { authApi } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'
import { createSession } from '@/lib/auth-session'
import { extractError } from '@/app/auth/utils'
import { useOtpInput } from '@/hooks/useOtpInput'
import { useResendTimer } from '@/hooks/useResendTimer'
import { formatPhone } from '@/lib/format'
import { isPhoneAuthEnabled } from '@/lib/features'
import { cn } from '@/lib/utils'
import { sanitizeReturnTo } from '@/lib/routes'
import { TurnstileWidget } from '@/components/auth/TurnstileWidget'
import { TurnstileActions } from '@/lib/turnstile-actions'

type Step = 'identifier' | 'otp' | 'role-check'
type Mode = 'phone' | 'email'
type RoleResult = 'loading' | 'allowed' | 'denied'

interface SupportAuthPageProps { returnTo: string }

function isValidEmail(e: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)
}

export function SupportAuthPage({ returnTo: rawReturnTo }: SupportAuthPageProps) {
  const router = useRouter()
  const { setTokens, setUser, logout } = useAuthStore()
  // Defense-in-depth: re-sanitise to avoid trust-boundary dependency on caller.
  const returnTo = sanitizeReturnTo(rawReturnTo, '/support', 'support')
  const phoneAuthOn = isPhoneAuthEnabled()

  const [step, setStep] = useState<Step>('identifier')
  const [mode, setMode] = useState<Mode>(phoneAuthOn ? 'phone' : 'email')
  const [digits, setDigits] = useState('')
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [roleResult, setRoleResult] = useState<RoleResult>('loading')
  const resendTimer = useResendTimer()
  const fullPhone = `+7${digits}`
  // F11 — Turnstile gates OTP request to defeat brute-force / SMS-bomb
  // attacks against support accounts. See AdminAuthPage for the full
  // rationale; this file applies the same pattern.
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null)
  const turnstileRequired = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY)

  const verifyOtp = useCallback(async (code: string) => {
    setLoading(true)
    try {
      const res = mode === 'phone' && phoneAuthOn
        ? await authApi.verifyPhoneOtp(fullPhone, code)
        : await authApi.verifyEmailOtp(email, code)
      const tokens = res.data.data!
      // Store RT in HttpOnly cookie, AT in memory for whoami() call
      await createSession(tokens.refreshToken)
      setTokens(tokens.accessToken, tokens.refreshToken)
      const me = await authApi.whoami()
      const user = me.data.data!
      setStep('role-check')
      // Single role-allowlist enforcement point — same call for phone and email
      // branches (B7 acceptance criterion).
      if (['SUPPORT', 'FINANCE', 'ADMIN', 'SUPER_ADMIN'].includes(user.role)) {
        setUser(user)
        setRoleResult('allowed'); router.replace(returnTo); toast.success('Вы вошли!')
      } else {
        // Role not allowed — immediately clear stored tokens
        logout()
        setRoleResult('denied')
      }
    } catch (err) { logout(); toast.error(extractError(err, 'Неверный код')); otp.reset() }
    finally { setLoading(false) }
  }, [mode, phoneAuthOn, fullPhone, email]) // eslint-disable-line react-hooks/exhaustive-deps

  const otp = useOtpInput(verifyOtp)

  async function requestOtp() {
    if (mode === 'phone' && phoneAuthOn) {
      if (digits.length < 10) return
    } else {
      if (!isValidEmail(email)) return
    }
    if (turnstileRequired && !turnstileToken) return
    setLoading(true)
    try {
      if (mode === 'phone' && phoneAuthOn) {
        await authApi.requestPhoneOtp(fullPhone, turnstileToken)
      } else {
        await authApi.requestEmailOtp(email, turnstileToken)
      }
      setTurnstileToken(null)
      setStep('otp'); resendTimer.start(60); toast.success('Код отправлен')
    } catch (err) {
      setTurnstileToken(null)
      toast.error(extractError(err, 'Ошибка'))
    } finally {
      setLoading(false)
    }
  }

  function doLogout() {
    logout(); setStep('identifier'); setDigits(''); setEmail(''); otp.reset(); setRoleResult('loading')
    setMode(phoneAuthOn ? 'phone' : 'email')
    setTurnstileToken(null)
  }

  async function resend() {
    if (resendTimer.isActive) return
    if (turnstileRequired && !turnstileToken) return
    try {
      if (mode === 'phone' && phoneAuthOn) {
        await authApi.requestPhoneOtp(fullPhone, turnstileToken)
      } else {
        await authApi.requestEmailOtp(email, turnstileToken)
      }
      setTurnstileToken(null)
      resendTimer.start(60); toast.success('Код отправлен')
    } catch {
      setTurnstileToken(null)
      toast.error('Ошибка')
    }
  }

  const otpIdentifier = mode === 'phone' && phoneAuthOn ? `+7 ${formatPhone(digits)}` : email
  const submitDisabled = loading || (
    mode === 'phone' && phoneAuthOn ? digits.length < 10 : !isValidEmail(email)
  ) || (turnstileRequired && !turnstileToken)

  return (
    <div className="fixed inset-0 overflow-y-auto bg-surface-base">
      {/* Soft violet radial wash at top — shifted from gold to violet to
          anchor the new wordmark-pill identity (parallels Admin's dark-
          stripe + Master's dark-glass treatment, support gets the violet
          glow as its signature). */}
      <div className="pointer-events-none fixed inset-x-0 top-0 h-72 -z-10"
        style={{ background: 'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(var(--raw-violet-rgb),0.07) 0%, transparent 70%)' }} />

      <div className="flex min-h-full items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm">
          {/* Logo — "Qleex" + violet "Support" chip UNDER it, both stacked
              on the same vertical axis (flex flex-col items-center, not
              text-center — the latter only centers inline content within
              each block, leading to sub-pixel offset between Qleex and
              the chip when the chip's width ≠ wordmark width). */}
          {/* Same solid-violet rounded-md pill pattern as Master/Admin, but
              Geist Mono font for the third distinct font in the trio
              (Master=Inter, Admin=Lora, Support=Mono). flex-col items-center
              keeps wordmark + pill on the same axis (text-center alone
              caused sub-pixel offset). */}
          <div className="mb-8 flex flex-col items-center">
            <h1 className="font-display m-0 text-[32px] font-bold leading-none tracking-tight text-foreground">Qleex</h1>
            <span className="font-mono mt-3 inline-block rounded-md bg-primary px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-white">
              Support
            </span>
            <p className="mt-3 text-[13px] text-text-muted">Панель поддержки</p>
          </div>

          {/* Card — violet outline + soft violet glow shadow */}
          <div className="rounded-2xl border bg-white p-7"
            style={{
              borderColor: 'rgba(124,58,237,0.18)',
              boxShadow: '0 12px 40px rgba(124,58,237,0.10), 0 2px 8px rgba(26,22,37,0.04)',
            }}>
            {step === 'identifier' && (
              <div className="space-y-5">
                {/* Mode tabs — hidden when phone-auth is off (email-only) */}
                {phoneAuthOn && (
                  <div className="flex rounded-xl border border-border-rest p-1">
                    {([
                      { key: 'phone' as Mode, icon: Phone, label: 'Телефон' },
                      { key: 'email' as Mode, icon: Mail, label: 'Email' },
                    ]).map(tab => (
                      <button
                        key={tab.key}
                        onClick={() => setMode(tab.key)}
                        data-testid={tab.key === 'phone' ? 'support-mode-phone' : 'support-mode-email'}
                        className={cn(
                          'flex flex-1 items-center justify-center gap-2 rounded-lg py-2 text-[13px] font-semibold transition-all',
                          mode === tab.key
                            ? 'bg-primary text-white shadow-sm'
                            : 'text-text-muted hover:text-foreground',
                        )}
                      >
                        <tab.icon size={14} />
                        {tab.label}
                      </button>
                    ))}
                  </div>
                )}

                {mode === 'phone' && phoneAuthOn && (
                  <div>
                    {/* eslint-disable-next-line jsx-a11y/label-has-for */}
                    <label htmlFor="support-phone-input" className="mb-1.5 block text-[13px] font-medium text-foreground">Телефон</label>
                    <div className="flex items-center gap-2 rounded-xl border border-border-rest bg-white px-4 py-3">
                      <span className="shrink-0 text-[15px] font-medium text-text-muted">+7</span>
                      <input id="support-phone-input" type="tel" inputMode="numeric" aria-label="Номер телефона" value={formatPhone(digits)} onChange={e => setDigits(e.target.value.replace(/\D/g, '').slice(0, 10))}
                        onKeyDown={e => { if (e.key === 'Enter') requestOtp() }} placeholder="(900) 123-45-67"
                        className="flex-1 bg-transparent text-[15px] text-foreground placeholder:text-text-placeholder outline-none" autoFocus // eslint-disable-line jsx-a11y/no-autofocus
                      />
                    </div>
                  </div>
                )}

                {(mode === 'email' || !phoneAuthOn) && (
                  <div>
                    {/* eslint-disable-next-line jsx-a11y/label-has-for */}
                    <label htmlFor="support-email-input" className="mb-1.5 block text-[13px] font-medium text-foreground">Email</label>
                    <div className="flex items-center gap-2 rounded-xl border border-border-rest bg-white px-4 py-3">
                      <Mail size={16} className="shrink-0 text-text-muted" />
                      <input id="support-email-input" type="email" inputMode="email" aria-label="Email" value={email} onChange={e => setEmail(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') requestOtp() }} placeholder="support@qleex.com"
                        data-testid="support-email-input"
                        className="flex-1 bg-transparent text-[15px] text-foreground placeholder:text-text-placeholder outline-none" autoFocus // eslint-disable-line jsx-a11y/no-autofocus
                      />
                    </div>
                  </div>
                )}

                {/* F11 — see AdminAuthPage for rationale. */}
                <TurnstileWidget
                  action={TurnstileActions.STAFF_LOGIN}
                  onSuccess={setTurnstileToken}
                  onExpire={() => setTurnstileToken(null)}
                  onError={() => setTurnstileToken(null)}
                  onTimeout={() => setTurnstileToken(null)}
                />

                <button onClick={requestOtp} disabled={submitDisabled}
                  className="w-full rounded-full bg-primary py-3 text-[15px] font-bold text-white shadow-[0_2px_8px_rgba(var(--raw-violet-rgb),0.2)] hover:bg-primary/90 disabled:opacity-40">
                  {loading ? <Loader2 size={18} className="mx-auto animate-spin" /> : 'Войти'}
                </button>
              </div>
            )}

            {step === 'otp' && (
              <div className="space-y-5">
                <button onClick={() => { setStep('identifier'); otp.reset() }} className="flex items-center gap-1 text-[13px] text-text-muted hover:text-foreground"><ChevronLeft size={16} /> Назад</button>
                <div className="text-center">
                  <h2 className="font-display text-[18px] font-semibold text-foreground">Код подтверждения</h2>
                  <p className="mt-1 text-[14px] text-text-muted">{otpIdentifier}</p>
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
