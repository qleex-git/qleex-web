'use client'

import { useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { ChevronLeft, LogOut, ShieldX, Loader2, Mail, Lock, KeyRound } from 'lucide-react'
import { startAuthentication } from '@simplewebauthn/browser'
import { authApi } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'
import { createSession } from '@/lib/auth-session'
import { extractError } from '@/app/auth/utils'
import { useOtpInput } from '@/hooks/useOtpInput'
import { useResendTimer } from '@/hooks/useResendTimer'
import { sanitizeReturnTo } from '@/lib/routes'
import { CaptchaWidget } from '@/components/auth/CaptchaWidget'
import { isCaptchaEnabled } from '@/lib/captcha'
import { TurnstileActions } from '@/lib/turnstile-actions'

type Step = 'credentials' | 'otp' | 'webauthn' | 'recovery' | 'role-check'
type RoleResult = 'loading' | 'allowed' | 'denied'

const ALLOWED_ROLES = ['ADMIN', 'SUPER_ADMIN']

interface AdminAuthPageProps { returnTo: string }

function isValidEmail(e: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)
}

// A dismissed OS passkey prompt surfaces as NotAllowedError/AbortError — intentional, not a failure.
function isWebauthnCancellation(err: unknown): boolean {
  const name = (err as { name?: string } | null)?.name
  return name === 'NotAllowedError' || name === 'AbortError'
}

export function AdminAuthPage({ returnTo: rawReturnTo }: AdminAuthPageProps) {
  const router = useRouter()
  const { setTokens, setUser, logout } = useAuthStore()
  // Defense-in-depth: sanitise here regardless of caller. Open-redirect safety
  // must not depend on a single upstream call site doing the right thing.
  const returnTo = sanitizeReturnTo(rawReturnTo, '/admin', 'admin')

  const [step, setStep] = useState<Step>('credentials')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [preAuthToken, setPreAuthToken] = useState('')
  const [recoveryCode, setRecoveryCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [roleResult, setRoleResult] = useState<RoleResult>('loading')
  const resendTimer = useResendTimer()
  // Turnstile gates step 1 (credentials) to defeat brute-force against staff
  // accounts. One-shot token; cleared after each submit so the next request
  // needs a fresh challenge. When SITE_KEY is unset (local dev) the gate is a
  // no-op. Password + email-OTP remain the primary factors regardless.
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null)
  const turnstileRequired = isCaptchaEnabled()

  // Establish the session and route by role / forced-password-change.
  const finalize = useCallback(async (accessToken: string, refreshToken: string, mustChange?: boolean) => {
    // Store RT in HttpOnly cookie, AT in memory for the follow-up call.
    await createSession(refreshToken)
    setTokens(accessToken, refreshToken)
    if (mustChange) {
      // Temp password: force a change before anything under /admin is reachable.
      router.replace('/auth/change-password')
      return
    }
    // whoami can fail (network / 5xx) AFTER tokens are set — that would leave an
    // authenticated-but-userless state (blank admin shell). Clear the session on any
    // failure here and rethrow so the caller surfaces the error.
    let user
    try {
      const me = await authApi.whoami()
      user = me.data.data!
    } catch (e) {
      logout()
      throw e
    }
    setStep('role-check')
    if (ALLOWED_ROLES.includes(user.role)) {
      setUser(user)
      setRoleResult('allowed'); router.replace(returnTo); toast.success('Вы вошли!')
    } else {
      // Role not allowed — immediately clear stored tokens.
      logout()
      setRoleResult('denied')
    }
  }, [returnTo]) // eslint-disable-line react-hooks/exhaustive-deps

  const verifyOtp = useCallback(async (code: string) => {
    if (!preAuthToken) return
    setLoading(true)
    try {
      const res = await authApi.staffLoginVerify(preAuthToken, code)
      const data = res.data.data!
      await finalize(data.accessToken, data.refreshToken, data.mustChangePassword)
    } catch (err) {
      toast.error(extractError(err, 'Неверный код'))
      otp.reset()
    } finally { setLoading(false) }
  }, [preAuthToken, finalize]) // eslint-disable-line react-hooks/exhaustive-deps

  const otp = useOtpInput(verifyOtp)

  // Step 2 (WebAuthn): fetch an assertion challenge, prompt the passkey, verify → finalize.
  const doWebauthn = useCallback(async () => {
    if (!preAuthToken) return
    setLoading(true)
    try {
      const opts = await authApi.staffLoginWebauthnOptions(preAuthToken)
      const optsJson = opts.data.data
      if (!optsJson) throw new Error('Сервер не вернул параметры passkey')
      const requestJson = JSON.parse(optsJson) as { publicKey: Parameters<typeof startAuthentication>[0]['optionsJSON'] }
      const assertion = await startAuthentication({ optionsJSON: requestJson.publicKey })
      const res = await authApi.staffLoginWebauthnVerify(preAuthToken, JSON.stringify(assertion))
      const data = res.data.data!
      await finalize(data.accessToken, data.refreshToken, data.mustChangePassword)
    } catch (err) {
      // Cancelled prompt (NotAllowedError/AbortError) is intentional — keep them on the step to
      // retry or switch to a recovery code; only surface a toast for genuine failures.
      if (!isWebauthnCancellation(err)) toast.error(extractError(err, 'Не удалось подтвердить passkey'))
    } finally { setLoading(false) }
  }, [preAuthToken, finalize])

  // Step 2 (recovery code) — fallback when the passkey is unavailable.
  const submitRecovery = useCallback(async () => {
    if (!preAuthToken || recoveryCode.trim().length === 0) return
    setLoading(true)
    try {
      const res = await authApi.staffLoginRecovery(preAuthToken, recoveryCode.trim())
      const data = res.data.data!
      await finalize(data.accessToken, data.refreshToken, data.mustChangePassword)
    } catch (err) {
      toast.error(extractError(err, 'Неверный код восстановления'))
    } finally { setLoading(false) }
  }, [preAuthToken, recoveryCode, finalize])

  // Step 1: email + password → pre-auth token (OTP sent) or tokens (break-glass).
  const startLogin = useCallback(async (isResend: boolean) => {
    setLoading(true)
    try {
      const res = await authApi.staffLogin(email, password, turnstileToken)
      const data = res.data.data!
      setTurnstileToken(null) // one-shot — fresh challenge for the next request
      if (data.otpRequired) {
        if (!data.preAuthToken) {
          // Backend bug / version skew — don't strand the user on a dead OTP screen.
          toast.error('Сервер не вернул токен авторизации')
          setStep('credentials')
          return
        }
        setPreAuthToken(data.preAuthToken)
        if (data.mfaMethod === 'WEBAUTHN') {
          // Passkey path — no OTP sent; user taps the button to run the assertion.
          setStep('webauthn')
        } else {
          setStep('otp'); resendTimer.start(60)
          toast.success(isResend ? 'Код отправлен заново' : 'Код отправлен')
        }
      } else {
        // Break-glass (otp-required=false): tokens issued directly after password.
        await finalize(data.accessToken!, data.refreshToken!, data.mustChangePassword)
      }
    } catch (err) {
      setTurnstileToken(null) // failed attempt also consumes the token
      toast.error(extractError(err, 'Неверный email или пароль'))
    } finally { setLoading(false) }
  }, [email, password, turnstileToken, finalize, resendTimer])

  function submitCredentials() {
    if (!isValidEmail(email) || password.length === 0) return
    if (turnstileRequired && !turnstileToken) return
    void startLogin(false)
  }

  async function resend() {
    if (resendTimer.isActive) return
    otp.reset() // clear any stale digits so they can't auto-submit against the new pre-auth token
    if (turnstileRequired && !turnstileToken) {
      // Token was consumed by step 1 and there is no widget on the OTP screen;
      // send the operator back to re-challenge rather than fail silently.
      toast.error('Пройдите проверку заново')
      setStep('credentials'); otp.reset()
      return
    }
    await startLogin(true)
  }

  function doLogout() {
    logout(); setStep('credentials'); setEmail(''); setPassword(''); setPreAuthToken(''); setRecoveryCode('')
    otp.reset(); setRoleResult('loading'); setTurnstileToken(null)
  }

  const submitDisabled = loading || !isValidEmail(email) || password.length === 0 || (turnstileRequired && !turnstileToken)

  return (
    <div className="fixed inset-0 overflow-y-auto bg-[#fafafa]">
      <div className="fixed inset-x-0 top-0 h-[3px] bg-foreground" />
      <div className="flex min-h-full items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 text-center">
            <h1 className="font-display text-[32px] font-bold tracking-tight text-foreground">Qleex</h1>
            <div className="mt-2">
              <span className="font-display inline-block rounded-md bg-foreground px-2.5 py-0.5 text-[12px] font-semibold uppercase tracking-[0.18em] text-background">
                Admin
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-border-rest bg-white p-7 shadow-sm">
            {step === 'credentials' && (
              <div className="space-y-5">
                <div>
                  {/* eslint-disable-next-line jsx-a11y/label-has-for */}
                  <label htmlFor="admin-email-input" className="mb-1.5 block text-[13px] font-medium text-foreground">Email</label>
                  <div className="flex items-center gap-2 rounded-lg border border-border-rest bg-white px-4 py-3">
                    <Mail size={16} className="shrink-0 text-text-muted" />
                    <input id="admin-email-input" type="email" inputMode="email" aria-label="Email" value={email} onChange={e => setEmail(e.target.value)}
                      placeholder="admin@qleex.com" data-testid="admin-email-input"
                      className="flex-1 bg-transparent text-[15px] text-foreground placeholder:text-text-placeholder outline-none" autoFocus // eslint-disable-line jsx-a11y/no-autofocus
                    />
                  </div>
                </div>

                <div>
                  {/* eslint-disable-next-line jsx-a11y/label-has-for */}
                  <label htmlFor="admin-password-input" className="mb-1.5 block text-[13px] font-medium text-foreground">Пароль</label>
                  <div className="flex items-center gap-2 rounded-lg border border-border-rest bg-white px-4 py-3">
                    <Lock size={16} className="shrink-0 text-text-muted" />
                    <input id="admin-password-input" type="password" aria-label="Пароль" value={password} onChange={e => setPassword(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter') submitCredentials() }} placeholder="••••••••"
                      data-testid="admin-password-input"
                      className="flex-1 bg-transparent text-[15px] text-foreground placeholder:text-text-placeholder outline-none"
                    />
                  </div>
                </div>

                {/* Turnstile gates the credentials submit. action="STAFF_LOGIN"
                    is the backend's canonical staff action; backend rejects
                    tokens whose embedded action does not match. onError leaves
                    the gate disabled rather than silently passing. */}
                <CaptchaWidget
                  action={TurnstileActions.STAFF_LOGIN}
                  onSuccess={setTurnstileToken}
                  onExpire={() => setTurnstileToken(null)}
                  onError={() => setTurnstileToken(null)}
                  onTimeout={() => setTurnstileToken(null)}
                />

                <button onClick={submitCredentials} disabled={submitDisabled}
                  className="w-full rounded-lg bg-foreground py-3 text-[15px] font-bold text-white hover:bg-foreground/90 disabled:opacity-40">
                  {loading ? <Loader2 size={18} className="mx-auto animate-spin" /> : 'Войти'}
                </button>
              </div>
            )}

            {step === 'otp' && (
              <div className="space-y-5">
                <button onClick={() => { setStep('credentials'); setPreAuthToken(''); otp.reset() }} className="flex items-center gap-1 text-[13px] text-text-muted hover:text-foreground"><ChevronLeft size={16} /> Назад</button>
                <div className="text-center">
                  <h2 className="text-[18px] font-semibold text-foreground">Код подтверждения</h2>
                  <p className="mt-1 text-[14px] text-text-muted">{email}</p>
                </div>
                <div className="flex justify-center gap-2" onPaste={otp.onPaste}>
                  {otp.values.map((v, i) => (
                    <input key={i} ref={el => { otp.refs.current[i] = el }} type="text" inputMode="numeric" maxLength={1} value={v} aria-label={`Цифра ${i + 1} кода подтверждения`}
                      onChange={e => otp.onChange(i, e.target.value)} onKeyDown={e => otp.onKeyDown(i, e)} autoFocus={i === 0} // eslint-disable-line jsx-a11y/no-autofocus
                      className="h-12 w-10 rounded-lg border border-border-rest text-center text-[18px] font-bold text-foreground outline-none focus:border-foreground focus:ring-1 focus:ring-foreground/20" />
                  ))}
                </div>
                {loading && <div className="flex justify-center"><Loader2 size={18} className="animate-spin text-text-muted" /></div>}
                <div className="text-center">{resendTimer.isActive ? <p className="text-[13px] text-text-placeholder">Повторно через {resendTimer.remaining} сек</p> : <button onClick={resend} className="text-[13px] text-text-muted underline hover:text-foreground">Отправить заново</button>}</div>
              </div>
            )}

            {step === 'webauthn' && (
              <div className="space-y-5">
                <button onClick={() => { setStep('credentials'); setPreAuthToken('') }} className="flex items-center gap-1 text-[13px] text-text-muted hover:text-foreground"><ChevronLeft size={16} /> Назад</button>
                <div className="text-center">
                  <h2 className="text-[18px] font-semibold text-foreground">Вход по passkey</h2>
                  <p className="mt-1 text-[14px] text-text-muted">{email}</p>
                </div>
                <button onClick={() => void doWebauthn()} disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-foreground py-3 text-[15px] font-bold text-white hover:bg-foreground/90 disabled:opacity-40">
                  {loading ? <Loader2 size={18} className="animate-spin" /> : <><KeyRound size={16} /> Подтвердить passkey</>}
                </button>
                <div className="text-center">
                  <button onClick={() => setStep('recovery')} className="text-[13px] text-text-muted underline hover:text-foreground">Использовать код восстановления</button>
                </div>
              </div>
            )}

            {step === 'recovery' && (
              <div className="space-y-5">
                <button onClick={() => setStep('webauthn')} className="flex items-center gap-1 text-[13px] text-text-muted hover:text-foreground"><ChevronLeft size={16} /> Назад</button>
                <div className="text-center">
                  <h2 className="text-[18px] font-semibold text-foreground">Код восстановления</h2>
                  <p className="mt-1 text-[14px] text-text-muted">Одноразовый код из списка, выданного при настройке passkey.</p>
                </div>
                <input type="text" aria-label="Код восстановления" value={recoveryCode} onChange={e => setRecoveryCode(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') void submitRecovery() }} placeholder="xxxx-xxxx-xxxx-xxxx" autoComplete="off"
                  className="w-full rounded-lg border border-border-rest px-4 py-3 text-center text-[15px] tracking-wider text-foreground outline-none focus:border-foreground"
                />
                <button onClick={() => void submitRecovery()} disabled={loading || recoveryCode.trim().length === 0}
                  className="w-full rounded-lg bg-foreground py-3 text-[15px] font-bold text-white hover:bg-foreground/90 disabled:opacity-40">
                  {loading ? <Loader2 size={18} className="mx-auto animate-spin" /> : 'Войти'}
                </button>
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
