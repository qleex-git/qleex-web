'use client'

import Link from 'next/link'
import { useQueries } from '@tanstack/react-query'
import { mastersApi } from '@/lib/api'
import { normalizeFilters } from '@/hooks/useMasters'
import { useCityStore } from '@/stores/city'
import { useNearViewport } from '@/features/home/hooks'
import {
  HOME_COLLECTIONS,
  collectionHref,
  collectionMasterFilters,
  collectionNarrowsSupply,
} from '@/features/home/collections'
import type { CollectionData } from '@/features/home/types'

const HEADING_ID = 'home-collections-heading'

/**
 * «Подборки» — curated saved searches over the public catalog
 * (see `@/features/home/collections` for the axes and why they are not categories).
 *
 * ── Request budget (the reason this file looks the way it does) ──────────────
 *
 * The naive version cost FOUR `GET /public/masters` round trips on every load of
 * the busiest page in the product, purely to decide what to render — below the
 * fold, behind five other sections most visitors never scroll past. Two
 * independent cuts, both without a new backend endpoint:
 *
 *  1. **Nothing fires on load.** The probes are gated on a latching
 *     IntersectionObserver sentinel (`useNearViewport`, 600px of lead time), so
 *     a visitor who bounces from the hero pays zero. A visitor who does scroll
 *     gets the data before the section reaches the viewport.
 *  2. **Three probes, not four.** A collection whose filter is sort-only
 *     («Выбор клиентов» → `sort=POPULAR`) cannot be emptied by its own filter:
 *     ORDER BY does not remove rows. Its supply is implied by any narrowing
 *     collection returning results, so it is never requested. See
 *     `collectionNarrowsSupply`.
 *
 * What was deliberately NOT done, and why:
 *  - *Derive it from data the page already has.* The homepage's only catalog read
 *     is `useMastersList({ sort: 'NEWEST' })` — the newest page of masters, with
 *     no city param. Deciding «есть ли мастер с рейтингом 4.5+» from the NEWEST
 *     page is systematically wrong (new masters have no reviews yet), and the
 *     list is paginated, so a miss is not evidence of absence.
 *  - *A count-only backend endpoint.* Correct long-term shape, but no public
 *     stats/aggregate endpoint exists in `qleex-git/Qleex` today (checked). The
 *     contract we would want is noted in the section's handover, not invented here.
 *
 * The probe keys stay byte-identical to `useMastersList`'s (`['masters',
 * normalizeFilters(f), 'all']`), so the click-through lands on an already-warm
 * catalog cache — the probe pays for itself.
 *
 * ── Honesty rules ───────────────────────────────────────────────────────────
 *  1. Every card is a real `<Link>` to `/masters?…` with params the catalog
 *     actually parses (asserted by `collections.test.ts` against
 *     `parseFiltersFromParams` — not assumed).
 *  2. A collection renders only once we KNOW it has supply in the visitor's city.
 *     Empty → dropped. A failed probe counts as "unknown", which is also dropped:
 *     a link into an unverified catalog is exactly the promise we refuse to make.
 *  3. Nothing renders while the probes are in flight — no heading over an empty
 *     grid, no skeleton that can hang forever.
 *  4. No counts are shown. The list endpoint is paginated, so its length is NOT
 *     "how many masters match" and must never be presented as one.
 */
function CollectionCard({ collection, href }: { collection: CollectionData; href: string }) {
  return (
    <Link
      href={href}
      data-testid={`home-collection-${collection.id}`}
      className="group flex flex-col overflow-hidden rounded-2xl shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      style={{ border: '1px solid var(--q-border-rest)' }}
    >
      {/* Decorative only — carries no information the title/desc don't. */}
      <div aria-hidden="true" className="relative h-36 sm:h-40" style={{ background: collection.gradient }} />
      <div className="flex flex-1 flex-col bg-card p-5">
        <h3 className="font-display text-base font-bold text-foreground sm:text-xl">
          {collection.title}
        </h3>
        <p className="mt-1 text-xs text-text-muted">{collection.desc}</p>
      </div>
    </Link>
  )
}

/** Collections whose filter can actually return zero rows — the only ones worth a request. */
const NARROWING = HOME_COLLECTIONS.filter((c) => collectionNarrowsSupply(c.filter))
const SORT_ONLY = HOME_COLLECTIONS.filter((c) => !collectionNarrowsSupply(c.filter))

export function CollectionsSection() {
  const { selectedCity } = useCityStore()
  const { ref, visible } = useNearViewport()

  // `useQueries` keeps the hook count stable regardless of `visible`; `enabled`
  // is what actually holds the requests back.
  const probes = useQueries({
    queries: NARROWING.map((c) => {
      const filters = collectionMasterFilters(c, selectedCity.name)
      return {
        // Same key shape as useMastersList ('masters', normalized, listingType).
        queryKey: ['masters', normalizeFilters(filters), 'all'],
        queryFn: () => mastersApi.list(filters).then((r) => r.data.data ?? []),
        enabled: visible,
        staleTime: 5 * 60_000,
        retry: false,
      }
    }),
  })

  const proven = new Set(NARROWING.filter((_, i) => (probes[i]?.data?.length ?? 0) > 0))

  // A sort-only collection is a re-ordering of the same city, so it is honest
  // exactly when some narrowing probe proved the city is not empty. In a
  // thin-supply city every narrowing probe comes back empty and the section
  // disappears whole — rather than degrading into a lone «Выбор клиентов» card
  // that is really just an unfiltered "browse everything" link in disguise.
  const cityHasSupply = proven.size > 0
  const collections = cityHasSupply
    ? HOME_COLLECTIONS.filter((c) => proven.has(c) || SORT_ONLY.includes(c))
    : []

  if (collections.length === 0) {
    // The sentinel must stay mounted while undecided, or the observer that
    // triggers the probes never gets a target.
    return <div ref={ref} aria-hidden="true" data-testid="home-collections-sentinel" />
  }

  return (
    <section className="pb-16 sm:pb-24" aria-labelledby={HEADING_ID}>
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="mb-8 flex items-center gap-3 sm:mb-10">
          <h2 id={HEADING_ID} className="font-display text-2xl font-semibold text-foreground sm:text-3xl">
            Подборки
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {collections.map((c) => (
            <CollectionCard key={c.id} collection={c} href={collectionHref(c, selectedCity.slug)} />
          ))}
        </div>
      </div>
    </section>
  )
}
