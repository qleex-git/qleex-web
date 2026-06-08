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
