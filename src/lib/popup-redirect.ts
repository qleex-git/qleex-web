/**
 * Pre-open + redirect pattern for popup-blocker survival.
 *
 * **Problem**: `window.open(url, '_blank')` called AFTER an async/await
 * (e.g. inside a Promise resolution from `fetch`) is not in the user-
 * gesture call stack anymore. Chrome / Safari / Firefox treat this as
 * an automated popup and block it (silently in Chrome, with a banner
 * in others). Users see "nothing happens" when they click a CTA whose
 * destination URL is fetched on demand (e.g. magic-link deeplinks).
 *
 * **Fix**: open a placeholder window *synchronously* at the click
 * moment — that captures the user-gesture context. Then redirect that
 * window's `.location` once the async work resolves with the real URL.
 *
 * Usage:
 * ```ts
 * function onClick() {
 *   const popup = preOpenPopup()
 *   stepUp.runWithStepUp(async () => {
 *     try {
 *       const res = await api.connect()
 *       redirectPopup(popup, res.data.deepLink)
 *     } catch (e) {
 *       closePopup(popup)
 *       toast.error('...')
 *     }
 *   })
 * }
 * ```
 *
 * Returns `null` when popups are entirely blocked for this origin
 * (user previously dismissed the popup-blocker permission). Callers
 * should toast a user-actionable message in that case.
 */
export type PreOpenedPopup = Window | null

/**
 * Open a blank popup synchronously. MUST be called from inside a user
 * gesture handler (click, keydown) to bypass the popup blocker.
 *
 * Loads `about:blank` with a friendly message so the user sees
 * something useful while the async work runs (otherwise the tab looks
 * broken). The message is intentionally minimal — most users will
 * never see it because the redirect happens within ~1s.
 */
export function preOpenPopup(message = 'Подготавливаем ссылку…'): PreOpenedPopup {
  const popup = window.open('about:blank', '_blank', 'noopener,noreferrer')
  if (popup === null) {
    // Popup blocked at the origin level — no permission, can't recover.
    return null
  }
  // Inject a minimal placeholder so the blank tab doesn't look broken.
  // Safari can throw on document.write to a foreign-origin (about:blank
  // is same-origin so this is safe). Wrapped in try just in case.
  try {
    popup.document.write(
      `<!doctype html><meta charset="utf-8"><title>${escapeHtml(message)}</title>` +
        `<body style="font-family:system-ui;padding:24px;color:#666;">${escapeHtml(message)}</body>`,
    )
  } catch {
    // Non-fatal — the blank tab just has a default title. Continue.
  }
  return popup
}

/**
 * Redirect the pre-opened popup to the real URL. No-ops cleanly if the
 * popup was blocked at open time (popup === null) — callers should
 * have already toasted in that path.
 *
 * Uses `.location.replace` rather than `.location.href = ` so the
 * about:blank placeholder doesn't leave a back-button entry.
 */
export function redirectPopup(popup: PreOpenedPopup, url: string): void {
  if (popup === null || popup.closed) return
  popup.location.replace(url)
}

/**
 * Close the pre-opened popup. Called when the async work fails (user
 * cancelled step-up, network error, etc.) so the blank tab doesn't
 * linger.
 */
export function closePopup(popup: PreOpenedPopup): void {
  if (popup === null || popup.closed) return
  try {
    popup.close()
  } catch {
    // Cross-origin restrictions can throw on close — non-fatal.
  }
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => {
    switch (c) {
      case '&': return '&amp;'
      case '<': return '&lt;'
      case '>': return '&gt;'
      case '"': return '&quot;'
      case "'": return '&#39;'
      default: return c
    }
  })
}
