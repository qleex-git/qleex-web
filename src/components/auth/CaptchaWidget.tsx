// ─── Captcha widget dispatcher ───────────────────────────────────────────────
// Renders the active provider's widget (Yandex SmartCaptcha / Cloudflare
// Turnstile / nothing) based on NEXT_PUBLIC_CAPTCHA_PROVIDER. Call sites stay
// provider-blind — same props regardless of provider. Mirrors the backend
// CaptchaService delegation.
// ─────────────────────────────────────────────────────────────────────────────

'use client'

import { getCaptchaProvider } from '@/lib/captcha'
import { TurnstileWidget } from '@/components/auth/TurnstileWidget'
import { YandexCaptchaWidget } from '@/components/auth/YandexCaptchaWidget'
import type { TurnstileAction } from '@/lib/turnstile-actions'

interface CaptchaWidgetProps {
  onSuccess: (token: string) => void
  onExpire?: () => void
  onError?: () => void
  onTimeout?: () => void
  action: TurnstileAction
  /**
   * Invisible-mode (Yandex) only: register the widget's execute() so the flow can
   * trigger verification at submit. Ignored by the visible Turnstile fallback.
   */
  registerExecute?: (fn: (() => Promise<string>) | null) => void
}

export function CaptchaWidget(props: CaptchaWidgetProps) {
  switch (getCaptchaProvider()) {
    case 'yandex':
      return <YandexCaptchaWidget {...props} />
    case 'turnstile': {
      // Turnstile is the visible token-on-success fallback — it has no execute()
      // bridge; strip the invisible-only prop so it isn't forwarded.
      const { registerExecute: _unused, ...rest } = props
      void _unused
      return <TurnstileWidget {...rest} />
    }
    default:
      return null
  }
}
