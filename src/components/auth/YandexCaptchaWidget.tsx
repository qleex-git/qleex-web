// ─── Yandex SmartCaptcha widget (INVISIBLE) ──────────────────────────────────
// Env: NEXT_PUBLIC_YANDEX_CAPTCHA_CLIENT_KEY=<client-key>. Without it → null.
//
// Invisible mode (Yandex docs: smartcaptcha/concepts/invisible-captcha): there is
// NO "I'm not a robot" checkbox. The widget is rendered once, hidden, and the
// flow calls execute() at form-submit time. Good users get a token silently; only
// suspicious traffic sees a challenge pop-up — and only at the moment of submit.
// This is the top-company pattern (reCAPTCHA v3 / Turnstile managed / hCaptcha
// invisible) and removes ALL the visible-checkbox reset friction (phone↔email
// switch, "вход по ссылке", minimise/reopen) because there is no checkbox state
// to lose.
//
// We expose execute() through `registerExecute`: the parent (useAuthFlow) stores
// it in a ref and awaits it inside submitPhone/submitEmail/submitMagicLink. The
// promise resolves with the token on the `success`/callback event and rejects on
// challenge-dismiss / network / js error so the submit can surface a message.
// `onSuccess`/`action` are accepted only for CaptchaWidget symmetry and ignored.
// ─────────────────────────────────────────────────────────────────────────────

'use client'

import { useCallback, useEffect, useRef } from 'react'
import type { TurnstileAction } from '@/lib/turnstile-actions'

const CLIENT_KEY = process.env.NEXT_PUBLIC_YANDEX_CAPTCHA_CLIENT_KEY ?? ''
const SCRIPT_SRC = 'https://smartcaptcha.yandexcloud.net/captcha.js'

interface SmartCaptcha {
  render: (
    container: HTMLElement,
    opts: {
      sitekey: string
      hl?: string
      invisible?: boolean
      hideShield?: boolean
      shieldPosition?: string
      callback?: (token: string) => void
    },
  ) => number
  execute: (widgetId: number) => void
  reset: (widgetId: number) => void
  destroy: (widgetId: number) => void
  subscribe: (widgetId: number, event: string, cb: (arg?: unknown) => void) => void
  getResponse: (widgetId: number) => string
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
      // Reaching here means the tag exists but window.smartCaptcha isn't ready yet
      // (the top-of-function guard already short-circuits the loaded case), so the
      // tag is still loading and these listeners will fire. `once` avoids any
      // listener build-up if this branch is somehow hit more than once.
      existing.addEventListener('load', () => resolve(), { once: true })
      existing.addEventListener('error', () => { scriptPromise = null; reject(new Error('smartcaptcha load error')) }, { once: true })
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
  /**
   * Invisible mode: the widget registers its `execute()` here on mount (and
   * `null` on unmount). The flow stores it and awaits it at submit to obtain a
   * fresh single-use token.
   */
  registerExecute?: (fn: (() => Promise<string>) | null) => void
  /** Mapped from SmartCaptcha's `token-expired`. */
  onExpire?: () => void
  /** Mapped from SmartCaptcha's `network-error` / `javascript-error`. */
  onError?: () => void
  /** Accepted for CaptchaWidget symmetry; not used in invisible mode (token flows through execute()). */
  onSuccess?: (token: string) => void
  /** Accepted for CaptchaWidget symmetry; SmartCaptcha has no timeout event → ignored. */
  onTimeout?: () => void
  /** Ignored — SmartCaptcha has no per-action token binding (Turnstile parity only). Optional to signal it's a no-op here. */
  action?: TurnstileAction
}

export function YandexCaptchaWidget({ onExpire, onError, registerExecute }: YandexCaptchaWidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const widgetIdRef = useRef<number | null>(null)
  // The in-flight execute() promise settlers. SmartCaptcha is event-based, so we
  // bridge its callback/events back to the awaiting submit handler.
  const pendingRef = useRef<{ resolve: (t: string) => void; reject: (e: Error) => void } | null>(null)
  // challenge-hidden → reject is deferred a tick; track it so unmount can cancel.
  const dismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Latest callbacks in refs so the render effect runs ONCE (parents pass inline
  // arrows that change identity every render — see the visible-widget bug where
  // effect deps recreated the widget and wiped the solved challenge).
  const onExpireRef = useRef(onExpire)
  const onErrorRef = useRef(onError)
  const registerExecuteRef = useRef(registerExecute)
  useEffect(() => {
    onExpireRef.current = onExpire
    onErrorRef.current = onError
    registerExecuteRef.current = registerExecute
  })

  const settlePending = useCallback((kind: 'resolve' | 'reject', value: string | Error) => {
    const p = pendingRef.current
    if (!p) return
    pendingRef.current = null
    if (kind === 'resolve') p.resolve(value as string)
    else p.reject(value as Error)
  }, [])

  // Stable execute(): reset() to discard any prior single-use token, then
  // execute() to mint a fresh one. Resolves on the success callback; rejects on
  // dismiss / network / js error so the submit handler can react.
  const execute = useCallback((): Promise<string> => {
    return new Promise<string>((resolve, reject) => {
      const id = widgetIdRef.current
      if (id === null || !window.smartCaptcha) {
        reject(new Error('CAPTCHA_NOT_READY'))
        return
      }
      // Supersede any prior in-flight execute (double-submit guard).
      settlePending('reject', new Error('CAPTCHA_SUPERSEDED'))
      pendingRef.current = { resolve, reject }
      try {
        window.smartCaptcha.reset(id)
        window.smartCaptcha.execute(id)
      } catch {
        settlePending('reject', new Error('CAPTCHA_EXEC_FAILED'))
      }
    })
  }, [settlePending])

  useEffect(() => {
    if (!CLIENT_KEY) return
    let cancelled = false

    loadScript()
      .then(() => {
        if (cancelled || !window.smartCaptcha || !containerRef.current) return
        if (widgetIdRef.current !== null) return
        containerRef.current.replaceChildren()
        const id = window.smartCaptcha.render(containerRef.current, {
          sitekey: CLIENT_KEY,
          hl: 'ru',
          invisible: true,
          callback: (token: string) => {
            settlePending('resolve', token)
          },
        })
        widgetIdRef.current = id
        // Challenge closed: if a submit is still awaiting (user dismissed the
        // pop-up without solving), reject it — but one tick late so a
        // near-simultaneous success callback wins the race.
        window.smartCaptcha.subscribe(id, 'challenge-hidden', () => {
          const p = pendingRef.current
          if (!p) return
          dismissTimerRef.current = setTimeout(() => {
            if (pendingRef.current === p) settlePending('reject', new Error('CAPTCHA_DISMISSED'))
          }, 150)
        })
        window.smartCaptcha.subscribe(id, 'network-error', () => {
          onErrorRef.current?.()
          settlePending('reject', new Error('CAPTCHA_NETWORK'))
        })
        window.smartCaptcha.subscribe(id, 'javascript-error', () => {
          onErrorRef.current?.()
          settlePending('reject', new Error('CAPTCHA_JS'))
        })
        window.smartCaptcha.subscribe(id, 'token-expired', () => onExpireRef.current?.())
        registerExecuteRef.current?.(execute)
      })
      .catch(() => {
        if (!cancelled) onErrorRef.current?.()
      })

    return () => {
      cancelled = true
      if (dismissTimerRef.current !== null) {
        clearTimeout(dismissTimerRef.current)
        dismissTimerRef.current = null
      }
      registerExecuteRef.current?.(null)
      settlePending('reject', new Error('CAPTCHA_UNMOUNTED'))
      if (widgetIdRef.current !== null && window.smartCaptcha) {
        window.smartCaptcha.destroy(widgetIdRef.current)
      }
      widgetIdRef.current = null
    }
    // Render once on mount; callbacks/execute are stable (refs + useCallback).
  }, [execute, settlePending])

  if (!CLIENT_KEY) return null
  // Invisible: no checkbox is rendered. The container hosts SmartCaptcha's shield
  // (the data-processing notice) which keeps us compliant without hideShield.
  return <div ref={containerRef} className="flex justify-center" />
}
