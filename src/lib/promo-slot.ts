/**
 * Promo slot — a single marketing-controlled card on the Продвижение hub.
 *
 * Content is driven by NEXT_PUBLIC_PROMO_SLOT_* env vars so marketing can push a message
 * (e.g. "online payments coming") by flipping config + redeploy, without a code change. The
 * `id` keys the per-campaign dismissal, so a new message re-shows even if the previous was hidden.
 *
 * Disabled by default (NEXT_PUBLIC_PROMO_SLOT_ENABLED !== 'true').
 */
export interface PromoSlotContent {
  id: string
  title: string
  body: string
  cta?: string
  href?: string
}

// Only same-origin relative paths or explicit http(s) links — never javascript:/data: (a CI
// typo in the env var would otherwise render an executable href on an authenticated page).
function safeHref(raw: string | undefined): string | undefined {
  if (!raw) return undefined
  return /^\/(?!\/)/.test(raw) || /^https?:\/\//i.test(raw) ? raw : undefined
}

export function getPromoSlot(): PromoSlotContent | null {
  if (process.env.NEXT_PUBLIC_PROMO_SLOT_ENABLED !== 'true') return null
  const title = process.env.NEXT_PUBLIC_PROMO_SLOT_TITLE
  const body = process.env.NEXT_PUBLIC_PROMO_SLOT_BODY
  if (!title || !body) return null
  return {
    id: process.env.NEXT_PUBLIC_PROMO_SLOT_ID || 'default',
    title,
    body,
    cta: process.env.NEXT_PUBLIC_PROMO_SLOT_CTA || undefined,
    href: safeHref(process.env.NEXT_PUBLIC_PROMO_SLOT_HREF),
  }
}
