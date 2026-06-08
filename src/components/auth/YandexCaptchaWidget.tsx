// ─── Yandex SmartCaptcha widget (visible, adaptive) ──────────────────────────
// Env: NEXT_PUBLIC_YANDEX_CAPTCHA_CLIENT_KEY=<client-key>. Without it → null.
//
// Renders the standard SmartCaptcha widget (the "I'm not a robot" box) centered
// under the form. It's adaptive: a normal user passes with one click (or none),
// suspicious traffic gets an extra challenge. On success the issued token
// enables the gated submit button (canSubmitOtp). `action` is accepted for
// interface symmetry with TurnstileWidget but ignored (SmartCaptcha has no
// per-action token binding).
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
      hl?: string
      callback?: (token: string) => void
    },
  ) => number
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
    const existing = document.querySelector<HTMLScriptElement>('script[data-qleex-smartcaptcha]')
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
      // A failed <script> element never fires `load` again; remove it so a later
      // loadScript() re-appends a fresh one instead of finding the dead element
      // (whose listeners would hang forever, permanently bricking captcha).
      script.remove()
      scriptPromise = null // allow retry on remount
      reject(new Error('smartcaptcha load error'))
    }
    document.head.appendChild(script)
  })
  return scriptPromise
}

interface YandexCaptchaWidgetProps {
  onSuccess: (token: string) => void
  /** Mapped from SmartCaptcha's `token-expired` event. */
  onExpire?: () => void
  /** Mapped from SmartCaptcha's `network-error` event. */
  onError?: () => void
  /** Accepted for TurnstileWidget symmetry; SmartCaptcha has no timeout event → ignored. */
  onTimeout?: () => void
  /** Ignored — SmartCaptcha has no per-action token binding (Turnstile parity only). */
  action: TurnstileAction
}

export function YandexCaptchaWidget({ onSuccess, onExpire, onError }: YandexCaptchaWidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const widgetIdRef = useRef<number | null>(null)

  // Hold the latest callbacks in refs so the render effect can run exactly ONCE
  // (empty deps). Parents pass inline arrows (e.g. onExpire={() => setToken(null)})
  // that change identity every render. If those were effect deps, the very first
  // success — onSuccess(token) → setState → parent re-render → new onExpire — would
  // re-run the effect, destroy() the widget and render a fresh one, WIPING the
  // just-solved challenge (the checkbox snaps back to empty and the token is lost).
  // Render-once + refs is the standard fix for wrapping imperative third-party
  // widgets whose callbacks must always see the latest closure.
  const onSuccessRef = useRef(onSuccess)
  const onExpireRef = useRef(onExpire)
  const onErrorRef = useRef(onError)
  // Sync refs after each render (commit phase) — never during render.
  useEffect(() => {
    onSuccessRef.current = onSuccess
    onExpireRef.current = onExpire
    onErrorRef.current = onError
  })

  useEffect(() => {
    if (!CLIENT_KEY) return
    let cancelled = false

    loadScript()
      .then(() => {
        if (cancelled || !window.smartCaptcha || !containerRef.current) return
        if (widgetIdRef.current !== null) return
        // Clear any leftover DOM before rendering. React Strict Mode runs
        // mount→cleanup→mount; the cleanup's destroy() can race the remount's
        // synchronous (already-loaded) render, so guarantee an empty container.
        containerRef.current.replaceChildren()
        const id = window.smartCaptcha.render(containerRef.current, {
          sitekey: CLIENT_KEY,
          hl: 'ru',
          callback: (token: string) => onSuccessRef.current(token),
        })
        widgetIdRef.current = id
        window.smartCaptcha.subscribe(id, 'token-expired', () => onExpireRef.current?.())
        window.smartCaptcha.subscribe(id, 'network-error', () => onErrorRef.current?.())
      })
      .catch(() => {
        if (!cancelled) onErrorRef.current?.()
      })

    return () => {
      cancelled = true
      if (widgetIdRef.current !== null && window.smartCaptcha) {
        window.smartCaptcha.destroy(widgetIdRef.current)
      }
      widgetIdRef.current = null
    }
    // Render once on mount; latest callbacks are read through refs above.
  }, [])

  if (!CLIENT_KEY) return null
  // Centered under the form; the SmartCaptcha widget is responsive and sizes
  // itself. min-height reserves space so the layout doesn't jump while the
  // script loads.
  return <div ref={containerRef} className="flex min-h-[72px] items-center justify-center" />
}
