/**
 * Feature flag: mobile contextual header (Phase 3 elevation).
 *
 * When enabled, client-facing pages render a slim per-page `ClientMobileHeader`
 * on mobile (back + title + city/search) instead of the search-forward `TopBar`
 * mobile chrome; the bottom tab bar owns primary navigation. Desktop is
 * unchanged (keeps the full `TopBar`). Home keeps its own hero header.
 *
 * Controlled via NEXT_PUBLIC_CONTEXTUAL_HEADER env var (build-time inlined).
 * NOTE: NEXT_PUBLIC_* vars are INLINED AT BUILD TIME by Next.js — toggling this
 * requires a rebuild + redeploy (same mechanism as isPaymentsEnabled).
 * RAMPED 2026-07-18: deploy-frontend.yml sets the build-arg 'true' by default
 * (`vars.NEXT_PUBLIC_CONTEXTUAL_HEADER || 'true'`), so prod builds it ON. To
 * disable without a code change, set the repo variable to 'false'. Recommend a
 * real-device pass at 375/390px after the first deploy (watch for a page's own
 * body <h1> duplicating the nav-bar title on subpages).
 */
export function isContextualHeaderEnabled(): boolean {
  return process.env.NEXT_PUBLIC_CONTEXTUAL_HEADER === 'true'
}
