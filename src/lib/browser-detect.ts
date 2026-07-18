/**
 * Best-effort browser/environment detection for building recovery guides
 * (e.g. "how to re-enable a denied geolocation permission"). A denied
 * permission cannot be re-prompted from code, so the only recourse is a
 * browser-specific step-by-step — which needs to know the actual browser.
 *
 * Pure and SSR-safe: pass a UA string to unit-test any branch; when called
 * with no arguments it reads `navigator.userAgent` / `navigator.platform`
 * (guarded), and `window.Telegram?.WebApp` for the Telegram in-app browser.
 */

export type BrowserKind =
  | 'chrome'
  | 'safari-ios'
  | 'safari-macos'
  | 'firefox'
  | 'edge'
  | 'yandex'
  | 'telegram-webview'
  | 'other'

function hasTelegramWebApp(): boolean {
  if (typeof window === 'undefined') return false
  // The Telegram in-app browser injects window.Telegram.WebApp.
  return Boolean((window as unknown as { Telegram?: { WebApp?: unknown } }).Telegram?.WebApp)
}

/**
 * Detect the user's browser family from a user-agent string (and, where
 * helpful, the platform). Order matters: the most specific / most-easily
 * masqueraded engines are checked before the Chrome fallback, because Yandex,
 * Edge and in-app WebViews all embed "Chrome" in their UA.
 *
 * @param ua              user-agent string; defaults to `navigator.userAgent`.
 * @param platform        platform hint; defaults to `navigator.platform`.
 * @param maxTouchPoints  touch-point count; defaults to `navigator.maxTouchPoints`.
 *                        Injectable so the iPadOS-as-MacIntel branch is unit-testable.
 */
export function detectBrowser(ua?: string, platform?: string, maxTouchPoints?: number): BrowserKind {
  const resolvedUa = ua ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '')
  const resolvedPlatform =
    platform ?? (typeof navigator !== 'undefined' ? navigator.platform ?? '' : '')
  const resolvedTouchPoints =
    maxTouchPoints ?? (typeof navigator !== 'undefined' ? navigator.maxTouchPoints ?? 0 : 0)

  if (!resolvedUa) return 'other'

  // 1. Telegram in-app browser — either the UA marker or the injected bridge.
  if (/Telegram/i.test(resolvedUa) || hasTelegramWebApp()) return 'telegram-webview'

  // 2. Yandex Browser — Chromium-based, carries "YaBrowser".
  if (/YaBrowser/i.test(resolvedUa)) return 'yandex'

  // 3. Microsoft Edge (Chromium) — "Edg/" (also EdgiOS / EdgA on mobile).
  if (/Edg(?:iOS|A)?\//i.test(resolvedUa)) return 'edge'

  // 4. Firefox (desktop "Firefox/" and iOS "FxiOS/").
  if (/Firefox\/|FxiOS\//i.test(resolvedUa)) return 'firefox'

  // 5. iOS Safari — an iPhone/iPad running the real Safari (not Chrome=CriOS /
  //    Firefox=FxiOS / Edge=EdgiOS, which are handled above).
  const isIOSDevice =
    /iPhone|iPad|iPod/i.test(resolvedUa) ||
    // iPadOS 13+ reports as "MacIntel" desktop Safari with touch points.
    (resolvedPlatform === 'MacIntel' &&
      resolvedTouchPoints > 1 &&
      /Safari/i.test(resolvedUa) &&
      !/CriOS|Chrome/i.test(resolvedUa))
  if (isIOSDevice && /Safari/i.test(resolvedUa) && !/CriOS/i.test(resolvedUa)) {
    return 'safari-ios'
  }

  // 6. macOS Safari — "Safari" on Macintosh, but not Chrome (which also carries
  //    "Safari" in its UA).
  if (/Macintosh/i.test(resolvedUa) && /Safari/i.test(resolvedUa) && !/Chrome|CriOS/i.test(resolvedUa)) {
    return 'safari-macos'
  }

  // 7. Chrome (and iOS Chrome "CriOS") — the broad Chromium fallback, last.
  if (/Chrome|CriOS/i.test(resolvedUa)) return 'chrome'

  return 'other'
}
