// ─── Yandex SmartCaptcha widget (invisible) ──────────────────────────────────
// Env: NEXT_PUBLIC_YANDEX_CAPTCHA_CLIENT_KEY=<client-key>. Without it → null.
//
// Invisible + adaptive: no checkbox; a challenge popup appears ONLY for traffic
// SmartCaptcha scores as suspicious. We `execute()` right after render so a
// token is obtained proactively for normal traffic (mirrors Cloudflare
// Turnstile's managed mode) — the token then enables the gated submit button.
// `action` is accepted for interface symmetry with TurnstileWidget but ignored
// (SmartCaptcha has no per-action token binding).
// ─────────────────────────────────────────────────────────────────────────────

'use client'

import { useEffect, useRef } from 'react'
import type { TurnstileAction } from '@/lib/turnstile-actions'

const CLIENT_KEY = process.env.NEXT_PUBLIC_YANDEX_CAPTCHA_CLIENT_KEY ?? ''
const SCRIPT_SRC = 'https://smartcaptcha.yandexcloud.net/captcha.js'

interface SmartCaptcha {
  render: (
    container: HTMLElement,
    opts: {
      sitekey: string
      invisible?: boolean
      hideShield?: boolean
      callback?: (token: string) => void
    },
  ) => number
  execute: (widgetId: number) => void
  destroy: (widgetId: number) => void
  subscribe: (widgetId: number, event: string, cb: () => void) => void
}

declare global {
  interface Window {
    smartCaptcha?: SmartCaptcha
  }
}

// Module-level singleton loader so multiple widget instances share one <script>.
let scriptPromise: Promise<void> | null = null
function loadScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('no window'))
  if (window.smartCaptcha) return Promise.resolve()
  if (scriptPromise) return scriptPromise
  scriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[data-qleex-smartcaptcha]`)
    if (existing) {
      existing.addEventListener('load', () => resolve())
      existing.addEventListener('error', () => reject(new Error('smartcaptcha load error')))
      return
    }
    const script = document.createElement('script')
    script.src = SCRIPT_SRC
    script.async = true
    script.defer = true
    script.dataset.qleexSmartcaptcha = '1'
    script.onload = () => resolve()
    script.onerror = () => {
      scriptPromise = null // allow retry on remount
      reject(new Error('smartcaptcha load error'))
    }
    document.head.appendChild(script)
  })
  return scriptPromise
}

interface YandexCaptchaWidgetProps {
  onSuccess: (token: string) => void
  onExpire?: () => void
  onError?: () => void
  onTimeout?: () => void
  action: TurnstileAction
}

export function YandexCaptchaWidget({ onSuccess, onExpire, onError }: YandexCaptchaWidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const widgetIdRef = useRef<number | null>(null)

  useEffect(() => {
    if (!CLIENT_KEY) return
    let cancelled = false

    loadScript()
      .then(() => {
        if (cancelled || !window.smartCaptcha || !containerRef.current) return
        if (widgetIdRef.current !== null) return
        const id = window.smartCaptcha.render(containerRef.current, {
          sitekey: CLIENT_KEY,
          invisible: true,
          hideShield: true,
          callback: (token: string) => onSuccess(token),
        })
        widgetIdRef.current = id
        window.smartCaptcha.subscribe(id, 'token-expired', () => onExpire?.())
        window.smartCaptcha.subscribe(id, 'network-error', () => onError?.())
        // Proactively run the (invisible) check so good traffic gets a token
        // without interaction; suspicious traffic sees the challenge popup.
        window.smartCaptcha.execute(id)
      })
      .catch(() => {
        if (!cancelled) onError?.()
      })

    return () => {
      cancelled = true
      if (widgetIdRef.current !== null && window.smartCaptcha) {
        window.smartCaptcha.destroy(widgetIdRef.current)
      }
      widgetIdRef.current = null
    }
  }, [onSuccess, onExpire, onError])

  if (!CLIENT_KEY) return null
  // Invisible mode renders no inline UI (challenge is a popup); the container is
  // just the mount point SmartCaptcha needs.
  return <div ref={containerRef} />
}
