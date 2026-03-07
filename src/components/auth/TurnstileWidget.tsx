// ─── Cloudflare Turnstile CAPTCHA Widget ─────────────────────────────────────
// Env var: NEXT_PUBLIC_TURNSTILE_SITE_KEY=<site-key>
// Without SITE_KEY the component renders nothing (returns null).
// ─────────────────────────────────────────────────────────────────────────────

'use client'

import { Turnstile } from '@marsidev/react-turnstile'

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? ''

interface TurnstileWidgetProps {
  onSuccess: (token: string) => void
  onExpire?: () => void
}

export function TurnstileWidget({ onSuccess, onExpire }: TurnstileWidgetProps) {
  if (!SITE_KEY) return null

  return (
    <div className="flex justify-center">
      <Turnstile
        siteKey={SITE_KEY}
        onSuccess={onSuccess}
        onExpire={onExpire}
        options={{ theme: 'auto', size: 'normal' }}
      />
    </div>
  )
}
