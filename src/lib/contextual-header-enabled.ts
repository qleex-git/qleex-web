/**
 * Feature flag: mobile contextual header (Phase 3 elevation).
 *
 * When enabled, client-facing pages render a slim per-page `ClientMobileHeader`
 * on mobile (back + title + city/search) instead of the search-forward `TopBar`
 * mobile chrome; the bottom tab bar owns primary navigation. Desktop is
 * unchanged (keeps the full `TopBar`). Home keeps its own hero header.
 *
 * Controlled via NEXT_PUBLIC_CONTEXTUAL_HEADER env var (default: false).
 * NOTE: NEXT_PUBLIC_* vars are INLINED AT BUILD TIME by Next.js — toggling this
 * requires a rebuild + redeploy, not just a container/Lockbox env change (same
 * mechanism as isPaymentsEnabled). Dark-launch: ship default-off, validate on a
 * real device at 375/390px, then ramp by rebuilding with the var set to 'true'.
 */
export function isContextualHeaderEnabled(): boolean {
  return process.env.NEXT_PUBLIC_CONTEXTUAL_HEADER === 'true'
}
