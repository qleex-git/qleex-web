/**
 * Persistence for the first-visit geolocation priming card
 * ({@link LocationAutoPrompt}). The card auto-appears at most ONCE per user —
 * the non-nagging posture chosen for the "Определить автоматически" flow.
 *
 * Why localStorage (not the `qleex_city_clarified` cookie): the clarified
 * cookie tracks whether the user confirmed their *city*; this flag tracks
 * whether we've already *offered precise GPS*. They're related but distinct —
 * a user can dismiss the GPS card yet still leave their IP city unconfirmed
 * (the soft confirm banner then remains the fallback), and vice-versa.
 */
const GEO_PROMPT_SEEN_KEY = 'qleex-geo-prompt-seen'

/**
 * True if the priming card has already been shown to this user (or if we can't
 * remember — localStorage disabled/blocked, or SSR). Fail-closed: when we can't
 * read the flag we treat it as "seen" so we never nag repeatedly on a browser
 * that can't persist the dismissal.
 */
export function hasSeenGeoPrompt(): boolean {
  if (typeof window === 'undefined') return true
  try {
    return window.localStorage.getItem(GEO_PROMPT_SEEN_KEY) != null
  } catch {
    return true
  }
}

/** Remember that the priming card was shown, so it never auto-appears again. */
export function markGeoPromptSeen(): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(GEO_PROMPT_SEEN_KEY, String(Date.now()))
  } catch {
    // Best-effort — a browser that rejects the write (private mode / quota)
    // will simply re-offer on a future cold visit. Acceptable.
  }
}
