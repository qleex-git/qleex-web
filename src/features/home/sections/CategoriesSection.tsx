'use client'

import Link from 'next/link'
import { useScrollReveal } from '@/features/home/hooks'
import { CATEGORY_OPTIONS } from '@/lib/filters'
import { useCityStore } from '@/stores/city'

// Category chips link straight to the structured `?category=<ENUM>` catalog
// filter (e.g. `/masters?category=HAIR`) — the same param the on-page filter
// sheet writes — rather than a free-text `?q=` search. That keeps the URL
// clean/ASCII and shareable, and avoids the AND-combine fragility where a
// localized service name in `q` silently drops matching masters (see
// useCatalogFilters.handleCategoryChange).
//
// «Другое» (OTHER) is a valid backend category but not a meaningful home-page
// browse entry point, so it's excluded from the rail.
const HOME_CATEGORIES = CATEGORY_OPTIONS.filter((c) => c.value !== 'OTHER')

export function CategoriesSection() {
  const { ref: sectionRef, visible } = useScrollReveal()
  const { selectedCity } = useCityStore()

  return (
    <section className="py-12 sm:py-16" ref={sectionRef}>
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div
          className="flex flex-wrap justify-center gap-3 sm:gap-4"
          style={{
            opacity: visible ? 1 : 0,
            transform: visible ? 'translateY(0)' : 'translateY(16px)',
            transition: 'opacity 0.6s ease, transform 0.6s ease',
          }}
        >
          {HOME_CATEGORIES.map(cat => (
            <Link
              key={cat.value}
              href={`/masters?category=${cat.value}&city=${selectedCity.slug}`}
              className="rounded-full border border-border-interactive bg-white px-5 py-2.5 text-sm font-medium text-text-deep transition-all hover:border-border-focus hover:bg-surface-tinted hover:shadow-sm"
            >
              {cat.label}
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}
