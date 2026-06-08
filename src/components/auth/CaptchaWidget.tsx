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
}

export function CaptchaWidget(props: CaptchaWidgetProps) {
  switch (getCaptchaProvider()) {
    case 'yandex':
      return <YandexCaptchaWidget {...props} />
    case 'turnstile':
      return <TurnstileWidget {...props} />
    default:
      return null
  }
}
