'use client'

import { useState, useCallback, useRef } from 'react'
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
import { FormError, fieldErrorProps } from '@/components/ui/form-error'
import { CaptchaWidget } from '@/components/auth/CaptchaWidget'
import { captchaErrorMessage } from '@/lib/captcha'
import { useInvisibleCaptcha } from '@/hooks/useInvisibleCaptcha'
import { TurnstileActions } from '@/lib/turnstile-actions'
import { canAccessSupport } from '@/lib/permissions'

type Step = 'credentials' | 'otp' | 'webauthn' | 'recovery' | 'role-check'
type RoleResult = 'loading' | 'allowed' | 'denied'

// Single source of truth: canAccessSupport = SUPPORT/SUPER_ADMIN. The old local
// list also admitted ADMIN/FINANCE, who then got bounced by SupportLayout —
// login succeeded then immediately failed. Align to the layout guard.

interface SupportAuthPageProps { returnTo: string }

function isValidEmail(e: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)
}

// A dismissed OS passkey prompt surfaces as NotAllowedError/AbortError — intentional, not a failure.
function isWebauthnCancellation(err: unknown): boolean {
  const name = (err as { name?: string } | null)?.name
  return name === 'NotAllowedError' || name === 'AbortError'
}

export function SupportAuthPage({ returnTo: rawReturnTo }: SupportAuthPageProps) {
  const router = useRouter()
  const { setTokens, setUser, logout } = useAuthStore()
  // Defense-in-depth: re-sanitise to avoid trust-boundary dependency on caller.
  const returnTo = sanitizeReturnTo(rawReturnTo, '/support', 'support')

  const [step, setStep] = useState<Step>('credentials')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  // Blur-gated ("touched") validation: the submit button is disabled until the
  // credentials are well-formed, which without a message is a dead end for a
  // screen-reader user. Validating on blur (not on keystroke) means the
  // role="alert" region announces once when the operator leaves the field
  // instead of on every character typed.
  const [emailTouched, setEmailTouched] = useState(false)
  const [passwordTouched, setPasswordTouched] = useState(false)
  const [preAuthToken, setPreAuthToken] = useState('')
  const [recoveryCode, setRecoveryCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [roleResult, setRoleResult] = useState<RoleResult>('loading')
  const resendTimer = useResendTimer()
  // Captcha gates step 1 (invisible Yandex / visible Turnstile); see
  // AdminAuthPage + useInvisibleCaptcha for the full rationale.
  const captcha = useInvisibleCaptcha()
  // Guards startLogin against a double-tap landing a second invisible execute().
  const requestSubmittingRef = useRef(false)

  const finalize = useCallback(async (accessToken: string, refreshToken: string, mustChange?: boolean) => {
    await createSession(refreshToken)
    setTokens(accessToken, refreshToken)
    if (mustChange) {
      router.replace('/auth/change-password')
      return
    }
    // whoami failing after setTokens would leave an authenticated-but-userless state — clear
    // the session and rethrow so the caller surfaces the error.
    let user
    try {
      const me = await authApi.whoami()
      user = me.data.data!
    } catch (e) {
      logout()
      throw e
    }
    setStep('role-check')
    if (canAccessSupport(user.role)) {
      setUser(user)
      setRoleResult('allowed'); router.replace(returnTo); toast.success('Вы вошли!')
    } else {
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

  const startLogin = useCallback(async (isResend: boolean) => {
    // Guard a double-tap from firing a second invisible execute() before the
    // button's `loading` disable renders (would surface a CAPTCHA_SUPERSEDED toast).
    if (requestSubmittingRef.current) return
    requestSubmittingRef.current = true
    setLoading(true)
    try {
      // Invisible captcha runs here (execute()-at-submit); visible token from state.
      const captchaToken = await captcha.resolveToken()
      const res = await authApi.staffLogin(email, password, captchaToken)
      const data = res.data.data!
      captcha.setVisibleToken(null)
      if (data.otpRequired) {
        if (!data.preAuthToken) {
          toast.error('Сервер не вернул токен авторизации')
          setStep('credentials')
          return
        }
        setPreAuthToken(data.preAuthToken)
        if (data.mfaMethod === 'WEBAUTHN') {
          setStep('webauthn')
        } else {
          setStep('otp'); resendTimer.start(60)
          toast.success(isResend ? 'Код отправлен заново' : 'Код отправлен')
        }
      } else {
        await finalize(data.accessToken!, data.refreshToken!, data.mustChangePassword)
      }
    } catch (err) {
      captcha.setVisibleToken(null)
      toast.error(captchaErrorMessage(err) ?? extractError(err, 'Неверный email или пароль'))
    } finally { requestSubmittingRef.current = false; setLoading(false) }
  }, [email, password, captcha.resolveToken, captcha.setVisibleToken, finalize, resendTimer]) // eslint-disable-line react-hooks/exhaustive-deps

  function submitCredentials() {
    if (!isValidEmail(email) || password.length === 0) return
    if (!captcha.canSubmit) return
    void startLogin(false)
  }

  async function resend() {
    if (resendTimer.isActive) return
    otp.reset() // clear stale digits so they can't auto-submit against the new pre-auth token
    if (captcha.required) {
      // No captcha widget on the OTP screen (visible token consumed by step 1;
      // invisible widget unmounted) → re-challenge on the credentials screen.
      toast.error('Пройдите проверку заново')
      setStep('credentials'); otp.reset()
      return
    }
    await startLogin(true)
  }

  function doLogout() {
    logout(); setStep('credentials'); setEmail(''); setPassword(''); setPreAuthToken(''); setRecoveryCode('')
    otp.reset(); setRoleResult('loading'); captcha.setVisibleToken(null)
  }

  const submitDisabled = loading || !isValidEmail(email) || password.length === 0 || !captcha.canSubmit
  const emailError = emailTouched && !isValidEmail(email) ? 'Введите корректный email' : null
  const passwordError = passwordTouched && password.length === 0 ? 'Введите пароль' : null

  return (
    <div className="fixed inset-0 overflow-y-auto bg-surface-base">
      {/* Soft violet radial wash at top — support's signature glow. */}
      <div className="pointer-events-none fixed inset-x-0 top-0 h-72 -z-10"
        style={{ background: 'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(var(--q-primary-rgb),0.07) 0%, transparent 70%)' }} />

      <div className="flex min-h-full items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex flex-col items-center">
            <h1 className="font-display m-0 text-3xl font-bold leading-none tracking-tight text-foreground">Qleex</h1>
            <span className="font-mono mt-3 inline-block rounded-md bg-primary px-2.5 py-0.5 text-xs font-semibold uppercase tracking-[0.12em] text-white">
              Support
            </span>
            <p className="mt-3 text-sm text-text-muted">Панель поддержки</p>
          </div>

          {/* Card — violet outline + soft violet glow shadow */}
          <div className="rounded-2xl border border-border-rest bg-card p-7"
            style={{
              borderColor: 'rgba(124,58,237,0.18)',
              boxShadow: '0 12px 40px rgba(124,58,237,0.10), 0 2px 8px rgba(26,22,37,0.04)',
            }}>
            {step === 'credentials' && (
              <div className="space-y-5">
                <div>
                  {/* eslint-disable-next-line jsx-a11y/label-has-for */}
                  <label htmlFor="support-email-input" className="mb-1.5 block text-sm font-medium text-foreground">Email</label>
                  <div className="flex items-center gap-2 rounded-xl border border-border-rest bg-card px-4 py-3">
                    <Mail size={16} className="shrink-0 text-text-muted" />
                    <input id="support-email-input" type="email" inputMode="email" aria-label="Email" value={email}
                      onChange={e => { setEmail(e.target.value); if (emailTouched) setEmailTouched(false) }}
                      onBlur={() => setEmailTouched(true)}
                      {...fieldErrorProps(!!emailError, 'support-email-error')}
                      placeholder="support@qleex.com" data-testid="support-email-input"
                      className="flex-1 bg-transparent text-base text-foreground placeholder:text-text-placeholder outline-none" autoFocus // eslint-disable-line jsx-a11y/no-autofocus
                    />
                  </div>
                  <FormError id="support-email-error" className="mt-1.5 text-xs">{emailError}</FormError>
                </div>

                <div>
                  {/* eslint-disable-next-line jsx-a11y/label-has-for */}
                  <label htmlFor="support-password-input" className="mb-1.5 block text-sm font-medium text-foreground">Пароль</label>
                  <div className="flex items-center gap-2 rounded-xl border border-border-rest bg-card px-4 py-3">
                    <Lock size={16} className="shrink-0 text-text-muted" />
                    <input id="support-password-input" type="password" aria-label="Пароль" value={password}
                      onChange={e => { setPassword(e.target.value); if (passwordTouched) setPasswordTouched(false) }}
                      onBlur={() => setPasswordTouched(true)}
                      {...fieldErrorProps(!!passwordError, 'support-password-error')}
                      onKeyDown={e => { if (e.key === 'Enter') submitCredentials() }} placeholder="••••••••"
                      data-testid="support-password-input"
                      className="flex-1 bg-transparent text-base text-foreground placeholder:text-text-placeholder outline-none"
                    />
                  </div>
                  <FormError id="support-password-error" className="mt-1.5 text-xs">{passwordError}</FormError>
                </div>

                {/* Captcha — invisible (Yandex, execute()-at-submit) / visible
                    (Turnstile). See AdminAuthPage for rationale. */}
                <CaptchaWidget
                  action={TurnstileActions.STAFF_LOGIN}
                  onSuccess={captcha.setVisibleToken}
                  onExpire={() => captcha.setVisibleToken(null)}
                  onError={() => captcha.setVisibleToken(null)}
                  onTimeout={() => captcha.setVisibleToken(null)}
                  registerExecute={captcha.registerExecute}
                />

                <button onClick={submitCredentials} disabled={submitDisabled}
                  className="w-full rounded-full bg-primary py-3 text-base font-bold text-white shadow-[0_2px_8px_rgba(var(--q-primary-rgb),0.2)] hover:bg-primary/90 disabled:opacity-40">
                  {loading ? <Loader2 size={18} className="mx-auto animate-spin" /> : 'Войти'}
                </button>
              </div>
            )}

            {step === 'otp' && (
              <div className="space-y-5">
                <button onClick={() => { setStep('credentials'); setPreAuthToken(''); otp.reset() }} className="flex items-center gap-1 text-sm text-text-muted hover:text-foreground"><ChevronLeft size={16} /> Назад</button>
                <div className="text-center">
                  <h2 className="font-display text-lg font-semibold text-foreground">Код подтверждения</h2>
                  <p className="mt-1 text-sm text-text-muted">{email}</p>
                </div>
                <div className="flex justify-center gap-2" onPaste={otp.onPaste}>
                  {otp.values.map((v, i) => (
                    <input key={i} ref={el => { otp.refs.current[i] = el }} type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={1} value={v} aria-label={`Цифра ${i + 1} кода подтверждения`}
                      onChange={e => otp.onChange(i, e.target.value)} onKeyDown={e => otp.onKeyDown(i, e)} autoFocus={i === 0} // eslint-disable-line jsx-a11y/no-autofocus
                      className="h-12 w-10 rounded-xl border border-border-rest text-center text-lg font-bold text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/20" />
                  ))}
                </div>
                {loading && <div className="flex justify-center"><Loader2 size={18} className="animate-spin text-text-muted" /></div>}
                <div className="text-center">{resendTimer.isActive ? <p className="text-sm text-text-placeholder">Повторно через {resendTimer.remaining} сек</p> : <button onClick={resend} className="text-sm text-primary underline hover:text-primary/80">Отправить заново</button>}</div>
              </div>
            )}

            {step === 'webauthn' && (
              <div className="space-y-5">
                <button onClick={() => { setStep('credentials'); setPreAuthToken('') }} className="flex items-center gap-1 text-sm text-text-muted hover:text-foreground"><ChevronLeft size={16} /> Назад</button>
                <div className="text-center">
                  <h2 className="font-display text-lg font-semibold text-foreground">Вход по passkey</h2>
                  <p className="mt-1 text-sm text-text-muted">{email}</p>
                </div>
                <button onClick={() => void doWebauthn()} disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3 text-base font-bold text-white shadow-[0_2px_8px_rgba(var(--q-primary-rgb),0.2)] hover:bg-primary/90 disabled:opacity-40">
                  {loading ? <Loader2 size={18} className="animate-spin" /> : <><KeyRound size={16} /> Подтвердить passkey</>}
                </button>
                <div className="text-center">
                  <button onClick={() => setStep('recovery')} className="text-sm text-primary underline hover:text-primary/80">Использовать код восстановления</button>
                </div>
              </div>
            )}

            {step === 'recovery' && (
              <div className="space-y-5">
                <button onClick={() => setStep('webauthn')} className="flex items-center gap-1 text-sm text-text-muted hover:text-foreground"><ChevronLeft size={16} /> Назад</button>
                <div className="text-center">
                  <h2 className="font-display text-lg font-semibold text-foreground">Код восстановления</h2>
                  <p className="mt-1 text-sm text-text-muted">Одноразовый код из списка, выданного при настройке passkey.</p>
                </div>
                <input type="text" aria-label="Код восстановления" value={recoveryCode} onChange={e => setRecoveryCode(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') void submitRecovery() }} placeholder="xxxx-xxxx-xxxx-xxxx" autoComplete="off"
                  className="w-full rounded-xl border border-border-rest px-4 py-3 text-center text-base tracking-wider text-foreground outline-none focus:border-primary"
                />
                <button onClick={() => void submitRecovery()} disabled={loading || recoveryCode.trim().length === 0}
                  className="w-full rounded-full bg-primary py-3 text-base font-bold text-white shadow-[0_2px_8px_rgba(var(--q-primary-rgb),0.2)] hover:bg-primary/90 disabled:opacity-40">
                  {loading ? <Loader2 size={18} className="mx-auto animate-spin" /> : 'Войти'}
                </button>
              </div>
            )}

            {step === 'role-check' && roleResult === 'denied' && (
              <div className="flex flex-col items-center text-center py-4 space-y-5">
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-state-error/10"><ShieldX size={24} className="text-state-error" /></div>
                <div><h2 className="font-display text-lg font-semibold text-foreground">Доступ запрещён</h2><p className="mt-2 text-sm text-text-muted">Только для сотрудников поддержки.</p></div>
                <button onClick={doLogout} className="flex w-full items-center justify-center gap-2 rounded-full border border-border-rest py-2.5 text-sm font-medium text-text-secondary hover:bg-surface-tinted"><LogOut size={16} /> Выйти</button>
              </div>
            )}
            {step === 'role-check' && roleResult === 'loading' && <div className="flex items-center justify-center py-8"><div className="h-6 w-6 animate-spin rounded-full border-2 border-border-rest border-t-primary" /></div>}
          </div>
          <p className="mt-6 text-center text-xs text-text-placeholder">Доступ для сотрудников поддержки</p>
        </div>
      </div>
    </div>
  )
}
