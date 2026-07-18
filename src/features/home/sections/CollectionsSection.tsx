'use client'

import type { CollectionData } from '@/features/home/types'

/**
 * "Подборки" (Collections) ships hidden until real, routable collections
 * exist. It was previously rendered as a permanently blurred / grayscaled
 * "Скоро" preview, which made the launched home page read as unfinished.
 * Following NearbySection's convention the section now returns null while
 * there is no real collection data. The full render path (card + grid) is
 * kept intact so restoring it is a one-line change: source `collections`
 * from the real data and the empty-guard falls through.
 */
function CollectionCard({ collection }: { collection: CollectionData }) {
  return (
    <div
      className="flex flex-col overflow-hidden rounded-2xl shadow-sm"
      style={{ border: '1px solid var(--q-border-rest)' }}
    >
      <div className="relative h-36 sm:h-40" style={{ background: collection.gradient }} />
      <div className="flex flex-1 flex-col bg-card p-5">
        <h3 className="font-display text-base font-bold text-foreground sm:text-lg">
          {collection.title}
        </h3>
        <p className="mt-1 text-xs text-text-muted">{collection.desc}</p>
      </div>
    </div>
  )
}

export function CollectionsSection() {
  // No real, routable collections exist yet, so the section renders nothing
  // instead of a blurred "Скоро" placeholder. Point `collections` at the real
  // data source to bring the grid back (the guard then falls through).
  const collections: CollectionData[] = []

  if (collections.length === 0) return null

  return (
    <section className="pb-16 sm:pb-24" aria-label="Подборки">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="mb-8 flex items-center gap-3 sm:mb-10">
          <h2 className="font-display text-2xl font-semibold text-foreground sm:text-3xl">
            Подборки
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {collections.map((c) => (
            <CollectionCard key={c.title} collection={c} />
          ))}
        </div>
      </div>
    </section>
  )
}
