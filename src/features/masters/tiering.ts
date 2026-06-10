/**
 * Tiered search rendering (category + q, avito-style). The backend marks each
 * item with `matchTier`: 1 — service-name match in the selected city, 2 —
 * same-city category match, 3 — other-city match. Items without a tier are
 * treated as tier 1 (strict mode / older payloads).
 */

export type MatchTier = 1 | 2 | 3

export interface TierGroup<T> {
  tier: MatchTier
  items: T[]
}

export function normalizeMatchTier(tier: number | null | undefined): MatchTier {
  if (tier == null || tier <= 1) return 1
  return tier === 2 ? 2 : 3
}

/**
 * Split a rendered list into consecutive same-tier runs (order preserved).
 * Insertion is transition-based, so it stays correct under client-side
 * filtering / pagination: a divider belongs before every group whose tier
 * differs from the previous one — including a list that starts at tier 2/3.
 */
export function groupByMatchTier<T extends { matchTier?: number | null }>(
  items: readonly T[],
): TierGroup<T>[] {
  const groups: TierGroup<T>[] = []
  for (const item of items) {
    const tier = normalizeMatchTier(item.matchTier)
    const last = groups[groups.length - 1]
    if (last && last.tier === tier) {
      last.items.push(item)
    } else {
      groups.push({ tier, items: [item] })
    }
  }
  return groups
}

/** Divider text above a tier group; tier 1 needs no header. */
export function tierDividerLabel(tier: MatchTier, categoryLabel: string): string | null {
  if (tier === 2) return `Далее — другие мастера категории «${categoryLabel}»`
  if (tier === 3) return 'Мастера в других городах'
  return null
}
