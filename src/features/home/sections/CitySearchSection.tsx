'use client'

import Link from 'next/link'
import type { City } from '@/stores/city'
import { FALLBACK_CITIES } from '@/stores/city'
import { POPULAR_SERVICES, categoryHref } from '@/lib/categories'

interface CitySearchSectionProps {
  readonly selectedCity: City
  readonly onCitySelect: (city: City) => void
}

export function CitySearchSection({ selectedCity, onCitySelect }: CitySearchSectionProps) {
  return (
    <section className="border-t border-border-rest bg-surface-base py-14 sm:py-20">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <h2
          className="mb-6 font-display text-xl font-semibold text-foreground sm:text-2xl"
        >
          Поиск по городу
        </h2>

        {/* City chips — show popular cities only.
            FALLBACK_CITIES expanded to 57 entries (parity with backend
            geoIP overlay) — without the isPopular filter we'd render
            three rows of chips on the home page. Popular = ~13 cities
            curated for the chip rail. */}
        <div className="mb-8 flex flex-wrap gap-2">
          {FALLBACK_CITIES.filter(c => c.isPopular).map(city => (
            <button
              key={city.id}
              className="rounded-full px-4 py-2 text-sm font-medium transition-all duration-200"
              style={{
                background: selectedCity.id === city.id ? 'var(--q-foreground)' : 'transparent',
                color: selectedCity.id === city.id ? '#fff' : 'var(--q-text-deep)',
                border: selectedCity.id === city.id ? '1px solid var(--q-foreground)' : '1px solid var(--q-border-interactive)',
              }}
              onClick={() => onCitySelect(city)}
            >
              {city.name}
            </button>
          ))}
        </div>

        {/* Популярные услуги активного города. Ссылка = единый формат
            «категория + услуга» (categoryHref): бэкенд включает ярусную
            выдачу — сначала точные совпадения по названию услуги в городе,
            ниже остальные мастера категории, затем другие города. */}
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {POPULAR_SERVICES.map(service => (
            <Link
              key={service.label}
              href={categoryHref(service.category, { q: service.label, citySlug: selectedCity.slug })}
              className="rounded-full border border-transparent px-4 py-2 text-[13px] text-text-secondary transition-all hover:border-border-focus hover:text-primary"
            >
              {service.label}
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}
