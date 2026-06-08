// ─── Captcha provider selection (build-time) ─────────────────────────────────
// Mirrors the backend `app.security.captcha.provider`. The active provider's
// CLIENT key is also baked in (NEXT_PUBLIC_YANDEX_CAPTCHA_CLIENT_KEY /
// NEXT_PUBLIC_TURNSTILE_SITE_KEY). Both layers MUST agree on the provider, else
// the FE issues a token the BE can't verify (or vice-versa).
//
// Default 'none' is fail-safe: a build missing the env var must NOT gate the
// OTP submit button on a token it can never obtain (that bricks login — exactly
// the Turnstile-baked-key footgun this abstraction replaces).
// ─────────────────────────────────────────────────────────────────────────────

export type CaptchaProvider = 'none' | 'yandex' | 'turnstile'

export function getCaptchaProvider(): CaptchaProvider {
  const p = (process.env.NEXT_PUBLIC_CAPTCHA_PROVIDER ?? '').toLowerCase()
  return p === 'yandex' || p === 'turnstile' ? p : 'none'
}

/** Whether any captcha gates the auth submit (provider !== 'none'). */
export function isCaptchaEnabled(): boolean {
  return getCaptchaProvider() !== 'none'
}

/**
 * Map an invisible-captcha rejection (thrown by YandexCaptchaWidget.execute via
 * the useInvisibleCaptcha bridge) to a user-facing message. Returns null for
 * non-captcha errors so the caller falls back to extractError (API/network).
 * Shared by useAuthFlow (client) and the staff auth pages (master/admin/support).
 */
export function captchaErrorMessage(err: unknown): string | null {
  const m = err instanceof Error ? err.message : ''
  switch (m) {
    case 'CAPTCHA_DISMISSED':
    case 'CAPTCHA_SUPERSEDED':
      return 'Проверка не пройдена. Попробуйте ещё раз.'
    case 'CAPTCHA_NETWORK':
    case 'CAPTCHA_JS':
      return 'Капча недоступна. Проверьте соединение и попробуйте снова.'
    case 'CAPTCHA_NOT_READY':
    case 'CAPTCHA_EXEC_FAILED':
    case 'CAPTCHA_UNMOUNTED':
      return 'Капча ещё загружается. Подождите секунду и попробуйте снова.'
    default:
      return null
  }
}
