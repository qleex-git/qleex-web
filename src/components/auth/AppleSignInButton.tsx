'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { getAppleClientId } from '@/lib/features'

/**
 * Apple Sign In button. Loads AppleID JS via CDN (script tag in layout)
 * and exposes the auth.signIn() flow with nonce binding for Stage-4
 * connect.
 *
 * Apple's JS SDK initialises with `AppleID.auth.init({...})` once per
 * page and then `AppleID.auth.signIn()` returns a promise resolving to
 * the authorization response containing id_token.
 *
 * Unlike Google's `renderButton`, Apple doesn't auto-render — we render
 * a styled button and call signIn() on click.
 */

declare global {
  interface Window {
    AppleID?: {
      auth: {
        init: (config: AppleAuthInit) => void
        signIn: () => Promise<AppleAuthResponse>
      }
    }
  }
}

interface AppleAuthInit {
  clientId: string
  scope: string
  redirectURI: string
  state?: string
  nonce?: string
  usePopup?: boolean
}

interface AppleAuthResponse {
  authorization: {
    id_token: string
    code?: string
    state?: string
  }
}

export interface AppleSignInButtonProps {
  intent: 'login' | 'connect'
  nonce?: string // required when intent === 'connect'
  onCredential: (idToken: string) => void
  label?: string
}

export function AppleSignInButton({ intent, nonce, onCredential, label = 'Войти через Apple' }: AppleSignInButtonProps) {
  const clientId = getAppleClientId()
  // Stage 4 review T-H3 — track whether the SDK is loaded so the button can
  // surface a loading state instead of silently failing on click. Without
  // this, mounting before the async script resolves leaves the button
  // clickable but non-functional (the handler hits the `!window.AppleID`
  // guard and console.debug-fails).
  const [sdkReady, setSdkReady] = useState(typeof window !== 'undefined' && !!window.AppleID)

  useEffect(() => {
    if (!clientId) return
    const safeClientId: string = clientId
    let cancelled = false
    let retries = 0
    const maxRetries = 50 // ~5s at 100ms — same bound as GoogleSignInButton

    function tryInit() {
      if (cancelled) return
      if (!window.AppleID) {
        if (++retries > maxRetries) {
          console.warn(
            'AppleSignInButton: AppleID SDK did not load within 5s ' +
              '(blocked by CSP, network failure, or not loaded in layout)',
          )
          return
        }
        setTimeout(tryInit, 100)
        return
      }
      try {
        window.AppleID.auth.init({
          clientId: safeClientId,
          scope: 'name email',
          redirectURI: `${window.location.origin}/auth/apple/callback`,
          nonce: intent === 'connect' ? nonce : undefined,
          usePopup: true,
        })
        setSdkReady(true)
      } catch {
        // AppleID.auth.init throws if called twice with different configs —
        // benign when the page re-renders. Swallow.
      }
    }
    tryInit()
    return () => { cancelled = true }
  }, [clientId, intent, nonce])

  async function handleClick() {
    if (!window.AppleID) {
      console.warn('AppleSignInButton: AppleID SDK not loaded')
      return
    }
    try {
      const resp = await window.AppleID.auth.signIn()
      onCredential(resp.authorization.id_token)
    } catch (e) {
      // User cancelled the popup — no error toast (UX noise).
      console.debug('AppleID signIn cancelled or failed', e)
    }
  }

  if (!clientId) {
    return (
      <p className="text-xs text-state-error">
        Apple не настроен — обратитесь в поддержку.
      </p>
    )
  }
  if (intent === 'connect' && !nonce) {
    return (
      <div className="text-xs text-text-secondary">Подготавливаем безопасное подключение…</div>
    )
  }

  return (
    <Button
      type="button"
      variant="outline"
      onClick={handleClick}
      data-testid="apple-signin-button"
      className="w-full bg-black text-white hover:bg-black/90"
      disabled={!sdkReady}
    >
      {sdkReady ? label : 'Загрузка Apple…'}
    </Button>
  )
}
