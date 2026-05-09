// ─── Cloudflare Turnstile CAPTCHA Widget ─────────────────────────────────────
// Env var: NEXT_PUBLIC_TURNSTILE_SITE_KEY=<site-key>
// Without SITE_KEY the component renders nothing (returns null).
//
// `action` binds the issued token to a specific form / endpoint — backend
// will reject the token if the action embedded in it does not match the
// endpoint that consumed it (audit-2026-05-09 VB4). Use values from
// `@/lib/turnstile-actions` so backend constants stay in sync.
// ─────────────────────────────────────────────────────────────────────────────

'use client'

import { Turnstile } from '@marsidev/react-turnstile'

import type { TurnstileAction } from '@/lib/turnstile-actions'

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? ''

interface TurnstileWidgetProps {
  onSuccess: (token: string) => void
  onExpire?: () => void
  action: TurnstileAction
}

export function TurnstileWidget({ onSuccess, onExpire, action }: TurnstileWidgetProps) {
  if (!SITE_KEY) return null

  return (
    <div className="flex justify-center">
      <Turnstile
        siteKey={SITE_KEY}
        onSuccess={onSuccess}
        onExpire={onExpire}
        options={{ theme: 'auto', size: 'normal', action }}
      />
    </div>
  )
}
