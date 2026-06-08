// ─── Invisible-captcha bridge (shared) ───────────────────────────────────────
// The provider-agnostic captcha bridge used by every auth surface that requests
// an OTP / magic-link / staff-login: the client AuthSheet (via useAuthFlow) AND
// the staff pages (MasterAuthPage / AdminAuthPage / SupportAuthPage).
//
// The footgun this prevents: Yandex SmartCaptcha runs INVISIBLE — there is no
// "I'm not a robot" checkbox and NO token until the form is submitted (the widget
// only mints one when execute() is called). So the submit button must NOT be gated
// on a token — otherwise execute() never fires and the button is permanently
// disabled (the "кнопка не нажимается" bug the staff pages had). For the visible
// Turnstile fallback the old token-gating still applies.
//
// Usage:
//   const captcha = useInvisibleCaptcha()
//   <CaptchaWidget action={…} onSuccess={captcha.setVisibleToken}
//      onExpire={() => captcha.setVisibleToken(null)} … registerExecute={captcha.registerExecute} />
//   <button disabled={… || !captcha.canSubmit} …>
//   // in the submit handler:
//   const token = await captcha.resolveToken()   // executes invisible captcha now
//   await authApi.requestEmailOtp(email, token)
//   catch (e) { toast.error(captchaErrorMessage(e) ?? extractError(e, '…')) }
// ─────────────────────────────────────────────────────────────────────────────

'use client'

import { useCallback, useMemo, useRef, useState } from 'react'
import { getCaptchaProvider, isCaptchaEnabled } from '@/lib/captcha'

export interface InvisibleCaptcha {
  /** A captcha gates this surface (provider !== 'none'). */
  required: boolean
  /** Active provider runs invisible (Yandex) → execute()-at-submit, no token-gating. */
  invisible: boolean
  /** Whether the submit button may be enabled (always true for invisible/none). */
  canSubmit: boolean
  /** Visible-provider (Turnstile) token; null in invisible mode. */
  visibleToken: string | null
  /** Set/clear the visible-provider token (wire to CaptchaWidget onSuccess/onExpire/…). */
  setVisibleToken: (t: string | null) => void
  /** Register the invisible widget's execute() (pass to CaptchaWidget.registerExecute). */
  registerExecute: (fn: (() => Promise<string>) | null) => void
  /**
   * Produce the token to send with the request:
   *  - no captcha → null
   *  - invisible → trigger execute() now and await the fresh single-use token
   *    (rejects CAPTCHA_* if dismissed / network / not-ready)
   *  - visible → the already-solved token from state
   */
  resolveToken: () => Promise<string | null>
}

export function useInvisibleCaptcha(): InvisibleCaptcha {
  const [visibleToken, setVisibleToken] = useState<string | null>(null)
  const required = isCaptchaEnabled()
  const invisible = required && getCaptchaProvider() === 'yandex'
  const canSubmit = !required || invisible || Boolean(visibleToken)

  const executeRef = useRef<(() => Promise<string>) | null>(null)
  const registerExecute = useCallback((fn: (() => Promise<string>) | null) => {
    executeRef.current = fn
  }, [])

  const resolveToken = useCallback(async (): Promise<string | null> => {
    if (!required) return null
    if (invisible) {
      const exec = executeRef.current
      if (!exec) throw new Error('CAPTCHA_NOT_READY')
      return await exec()
    }
    return visibleToken
  }, [required, invisible, visibleToken])

  // Memoised so callers can safely put the whole object in a dep array / pass it
  // to a memoised child without re-firing every render. Recomputes only when a
  // member actually changes (canSubmit/visibleToken/resolveToken).
  return useMemo(
    () => ({ required, invisible, canSubmit, visibleToken, setVisibleToken, registerExecute, resolveToken }),
    [required, invisible, canSubmit, visibleToken, setVisibleToken, registerExecute, resolveToken],
  )
}
