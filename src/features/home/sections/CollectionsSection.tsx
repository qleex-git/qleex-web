'use client'

import { COLLECTIONS } from '@/features/home/constants'
import type { CollectionData } from '@/features/home/types'

/**
 * Collections section is intentionally rendered as a non-interactive
 * preview ("Скоро" / coming-soon). Cards are blurred + grayscaled, the
 * whole grid has pointer-events disabled, and the trailing "all masters"
 * arrow is removed. We keep the markup so the layout/spacing on the
 * home page doesn't shift; restore the live behavior by reverting this
 * file when collection routing is shipped.
 */
function CollectionCard({ collection }: { collection: CollectionData }) {
  return (
    <div
      className="flex flex-col overflow-hidden rounded-2xl shadow-sm"
      style={{ border: '1px solid var(--q-border-rest)' }}
      aria-disabled="true"
    >
      <div className="relative h-36 sm:h-40" style={{ background: collection.gradient }} />
      <div className="flex flex-1 flex-col bg-white p-5">
        <h3 className="font-display text-base font-bold text-foreground sm:text-lg">
          {collection.title}
        </h3>
        <p className="mt-1 text-xs text-text-muted">{collection.desc}</p>
      </div>
    </div>
  )
}

export function CollectionsSection() {
  return (
    <section className="pb-16 sm:pb-24" aria-label="Подборки (скоро)">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="mb-8 flex items-center gap-3 sm:mb-10">
          <h2 className="font-display text-2xl font-semibold text-foreground sm:text-3xl">
            Подборки
          </h2>
          <span className="rounded-full bg-surface-tinted px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-text-muted">
            Скоро
          </span>
        </div>

        <div
          className="pointer-events-none select-none grid grid-cols-1 gap-6 opacity-70 sm:grid-cols-2 lg:grid-cols-3"
          style={{ filter: 'blur(2px) grayscale(0.4)' }}
          aria-hidden="true"
        >
          {COLLECTIONS.map((c) => (
            <CollectionCard key={c.title} collection={c} />
          ))}
        </div>
      </div>
    </section>
  )
}
