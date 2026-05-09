// ─── Cloudflare Turnstile CAPTCHA Widget ─────────────────────────────────────
// Env var: NEXT_PUBLIC_TURNSTILE_SITE_KEY=<site-key>
// Without SITE_KEY the component renders nothing.
//
// `action` binds the issued token to a specific form / endpoint — backend
// will reject the token if the action embedded in it does not match the
// endpoint that consumed it (audit-2026-05-09 VB4). Use values from
// `@/lib/turnstile-actions` so backend constants stay in sync.
// ─────────────────────────────────────────────────────────────────────────────

'use client'

import { useMemo } from 'react'
import { Turnstile } from '@marsidev/react-turnstile'

import type { TurnstileAction } from '@/lib/turnstile-actions'

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? ''

interface TurnstileWidgetProps {
  onSuccess: (token: string) => void
  onExpire?: () => void
  action: TurnstileAction
}

export function TurnstileWidget({ onSuccess, onExpire, action }: TurnstileWidgetProps) {
  // Memoise options so reference identity is stable across rerenders that
  // don't change action — `@marsidev/react-turnstile` triggers re-init on
  // changed options ref. When `action` actually changes we DO want re-init
  // (a token minted for one action cannot be used for another), so action
  // is the dep — and call-sites place key={action} to ensure full unmount.
  // Phase 4-5 review (TS-reviewer MEDIUM).
  const options = useMemo(
    () => ({ theme: 'auto' as const, size: 'normal' as const, action }),
    [action],
  )

  // Conditional JSX (not early-return) keeps hooks on a stable order. If a
  // future revision adds useRef / useEffect for programmatic reset(), the
  // early-return-before-hooks pattern would silently violate Rules of Hooks
  // — rendering `null` after the hook keeps that contract. Phase 4-5 review.
  if (!SITE_KEY) {
    return null
  }

  return (
    <div className="flex justify-center">
      <Turnstile
        siteKey={SITE_KEY}
        onSuccess={onSuccess}
        onExpire={onExpire}
        options={options}
      />
    </div>
  )
}
