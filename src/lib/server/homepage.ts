import { publicFetch } from '@/lib/server/public-api'
import type { MasterProfileSummary } from '@/types/api'

export interface HomepageData {
  /** Editorial picks — masters with featured=true */
  featured: MasterProfileSummary[]
  /** High engagement — sorted by review count */
  popular: MasterProfileSummary[]
  /** Quality signal — rating >= 4.5 with enough reviews */
  topRated: MasterProfileSummary[]
}

const FEATURED_MAX = 12
const POPULAR_MAX = 8
const TOP_RATED_MAX = 12
const TOP_RATED_MIN_RATING = 4.5
const TOP_RATED_MIN_REVIEWS = 3

/**
 * Server-side homepage data composition.
 *
 * Fetches a broad set of masters once, then derives three
 * distinct section datasets with deduplication so the homepage
 * feels diverse rather than showing the same faces everywhere.
 *
 * Returns empty arrays gracefully on fetch failure.
 */
export async function getHomepageData(): Promise<HomepageData> {
  let masters: MasterProfileSummary[] | null = null

  try {
    const res = await publicFetch<MasterProfileSummary[]>(
      '/masters?sort=RATING',
      { revalidate: 60 },
    )
    masters = res
  } catch {
    // SSR fetch failed — degrade gracefully
    return { featured: [], popular: [], topRated: [] }
  }

  if (!masters || masters.length === 0) {
    return { featured: [], popular: [], topRated: [] }
  }

  const seenIds = new Set<string>()

  // 1. Featured — editorial picks, highest priority
  const featured = masters
    .filter((m) => m.featured && !m.onVacation)
    .slice(0, FEATURED_MAX)
  featured.forEach((m) => seenIds.add(m.id))

  // 2. Popular — by engagement, excluding featured to reduce duplication
  const popular = [...masters]
    .filter((m) => !m.onVacation)
    .sort((a, b) => b.reviewCount - a.reviewCount)
    .filter((m) => !seenIds.has(m.id))
    .slice(0, POPULAR_MAX)
  popular.forEach((m) => seenIds.add(m.id))

  // 3. Top rated — quality signal, excluding duplicates
  const topRated = masters
    .filter(
      (m) =>
        (m.averageRating ?? 0) >= TOP_RATED_MIN_RATING &&
        m.reviewCount >= TOP_RATED_MIN_REVIEWS &&
        !m.onVacation &&
        !seenIds.has(m.id),
    )
    .slice(0, TOP_RATED_MAX)

  return { featured, popular, topRated }
}
