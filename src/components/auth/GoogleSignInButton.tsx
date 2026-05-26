'use client'

import { useEffect, useRef } from 'react'
import { getGoogleClientId } from '@/lib/features'

/**
 * Google Identity Services button. Loads the GIS script (gated by
 * [isIdentityManagementEnabled] flag) and renders a sign-in button.
 *
 * **Two intents** (controlled by [intent] prop):
 *  - `'login'` — login flow on /auth page. NO nonce parameter (Stage-4
 *    decision: login is implicit-grant without per-request nonce).
 *  - `'connect'` — Stage-4 identity-management connect flow. nonce REQUIRED
 *    (passed to GIS, echoed into id_token's `nonce` claim, backend
 *    verifies + consumes).
 *
 * The component is intentionally minimal — just renders the Google button
 * and emits the id_token. Caller wraps in `useStepUp` for the connect path.
 */

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: GoogleInitConfig) => void
          renderButton: (parent: HTMLElement, options: GoogleButtonOptions) => void
        }
      }
    }
  }
}

interface GoogleInitConfig {
  client_id: string
  callback: (response: { credential: string }) => void
  nonce?: string
  use_fedcm_for_prompt?: boolean
}

interface GoogleButtonOptions {
  type?: 'standard' | 'icon'
  theme?: 'outline' | 'filled_blue' | 'filled_black'
  size?: 'large' | 'medium' | 'small'
  text?: 'signin_with' | 'signup_with' | 'continue_with'
  width?: number
}

export interface GoogleSignInButtonProps {
  intent: 'login' | 'connect'
  nonce?: string // required when intent === 'connect'
  onCredential: (idToken: string) => void
  label?: 'signin_with' | 'signup_with' | 'continue_with'
}

export function GoogleSignInButton({ intent, nonce, onCredential, label = 'continue_with' }: GoogleSignInButtonProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const clientId = getGoogleClientId()

  useEffect(() => {
    if (!clientId) {
      // Misconfigured deploy — surface nothing visually but log to console.
      console.warn('GoogleSignInButton: NEXT_PUBLIC_GOOGLE_CLIENT_ID not set')
      return
    }
    if (intent === 'connect' && !nonce) {
      // Stage-4 connect requires nonce — refuse to render without one
      // (would 401 at backend with IDENTITY_NONCE_INVALID anyway).
      return
    }

    // TS narrowing — clientId is now definitely string in this closure.
    const safeClientId: string = clientId
    let cancelled = false
    let retries = 0
    // Stage 4 review T-H2 — bounded retry. ~5 seconds (50 × 100ms) to wait
    // for the GIS script. If it never loads (CSP block, ad-blocker target,
    // network failure from RU residential ISP), stop the loop and surface
    // a user-facing message so the dead timer doesn't leak.
    const maxRetries = 50

    function tryRender() {
      if (cancelled) return
      if (!window.google?.accounts?.id || !containerRef.current) {
        // GIS script not loaded yet — retry shortly. The script tag is in
        // app/layout.tsx and loads async on first paint.
        if (++retries > maxRetries) {
          console.warn(
            'GoogleSignInButton: GIS script did not load within 5s ' +
              '(blocked by CSP, ad-blocker, or network failure)',
          )
          return
        }
        setTimeout(tryRender, 100)
        return
      }
      window.google.accounts.id.initialize({
        client_id: safeClientId,
        callback: (response) => {
          if (cancelled) return
          onCredential(response.credential)
        },
        nonce: intent === 'connect' ? nonce : undefined,
        use_fedcm_for_prompt: true,
      })
      window.google.accounts.id.renderButton(containerRef.current, {
        type: 'standard',
        theme: 'outline',
        size: 'large',
        text: label,
        width: 280,
      })
    }

    tryRender()
    return () => { cancelled = true }
  }, [clientId, intent, nonce, onCredential, label])

  if (!clientId) {
    return (
      <p className="text-xs text-state-error">
        Google не настроен — обратитесь в поддержку.
      </p>
    )
  }
  if (intent === 'connect' && !nonce) {
    return (
      <div className="text-xs text-text-secondary">Подготавливаем безопасное подключение…</div>
    )
  }

  return <div ref={containerRef} data-testid="google-signin-button" />
}
