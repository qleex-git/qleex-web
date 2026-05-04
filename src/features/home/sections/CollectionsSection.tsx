'use client'

import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { COLLECTIONS } from '@/features/home/constants'
import type { CollectionData, CollectionFilter } from '@/features/home/types'
import type { MasterFilters } from '@/hooks/useMasters'
import { mastersApi } from '@/lib/api'
import { useCityStore } from '@/stores/city'

const COLLECTION_COUNT_STALE_MS = 5 * 60_000

function buildHref(filter: CollectionFilter): string {
  const params = new URLSearchParams()
  if (filter.category) params.set('category', filter.category)
  if (filter.q) params.set('q', filter.q)
  if (filter.sort && filter.sort !== 'DEFAULT') params.set('sort', filter.sort)
  const qs = params.toString()
  return qs ? `/masters?${qs}` : '/masters'
}

function CollectionCard({ collection }: { collection: CollectionData }) {
  const { selectedCity } = useCityStore()
  const cityName = selectedCity.name

  const masterFilters: MasterFilters = {
    city: cityName,
    q: collection.filter.q,
    sort: collection.filter.sort,
    category: collection.filter.category,
  }

  const { data: masters } = useQuery({
    queryKey: ['collection-count', cityName, collection.filter],
    queryFn: async () => {
      const res = await mastersApi.list(masterFilters)
      return res.data.data ?? []
    },
    staleTime: COLLECTION_COUNT_STALE_MS,
  })

  const count = masters?.length

  return (
    <Link
      href={buildHref(collection.filter)}
      className="group flex flex-col overflow-hidden rounded-2xl shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg"
      style={{ border: '1px solid var(--q-border-rest)' }}
    >
      <div className="relative h-36 sm:h-40" style={{ background: collection.gradient }}>
        {count != null && count > 0 && (
          <span className="absolute bottom-3 left-4 rounded-full bg-white/20 px-2.5 py-1 text-[10px] font-bold text-white/90 backdrop-blur-sm">
            {count} {pluralMasters(count)}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col bg-white p-5">
        <h3 className="font-display text-base font-bold text-foreground sm:text-lg">
          {collection.title}
        </h3>
        <p className="mt-1 text-xs text-text-muted">{collection.desc}</p>
      </div>
    </Link>
  )
}

function pluralMasters(n: number): string {
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return 'мастер'
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return 'мастера'
  return 'мастеров'
}
export function CollectionsSection() {
  return (
    <section className="pb-16 sm:pb-24">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <h2 className="mb-8 font-display text-2xl font-semibold text-foreground sm:mb-10 sm:text-3xl">
          Подборки
        </h2>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {COLLECTIONS.map((c, i) => {
            const isLast = i === COLLECTIONS.length - 1
            const card = <CollectionCard key={c.title} collection={c} />

            if (!isLast) return card

            return (
              <div key={c.title} className="relative">
                {card}
                <Link
                  href="/masters"
                  aria-label="Все мастера в каталоге"
                  className="absolute -right-6 top-1/2 z-10 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-border-interactive bg-white text-text-deep shadow-lg transition-all hover:bg-surface-tinted hover:shadow-xl"
                >
                  <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true" focusable="false">
                    <path d="M7 4l5 5-5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </Link>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
