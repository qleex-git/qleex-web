'use client'

import { useMemo } from 'react'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { HomeMasterCard, HomeMasterCardSkeleton } from './HomeMasterCard'
import { MobileCarousel } from '@/components/shared/MobileCarousel'
import { useMastersList } from '@/hooks/useMasters'
import { useCityStore } from '@/stores/city'

interface RecommendedSectionProps {
  readonly page: number
  readonly onPageChange: (page: number) => void
  readonly totalPages: number
}

export function RecommendedSection({}: RecommendedSectionProps) {
  const { selectedCity } = useCityStore()
  const { data: masters, isLoading } = useMastersList({ city: selectedCity.name, sort: 'RATING' })

  const allMasters = useMemo(() => masters ?? [], [masters])

  // No real recommendations to show (thin/unseeded supply) → hide the whole
  // section rather than shipping a blurred "Скоро" placeholder that makes the
  // home page read as unlaunched. Mirrors NearbySection's return-null-when-empty
  // convention. The data-fetching hook above is kept, so the section re-appears
  // the moment real masters exist.
  if (!isLoading && allMasters.length === 0) return null

  return (
    <section className="pb-16 pt-4 sm:pb-24">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="mb-8 flex items-center gap-3 sm:mb-10">
          <h2 className="font-display text-2xl font-semibold text-foreground sm:text-3xl">
            Рекомендуемые
          </h2>
        </div>

        {isLoading && (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }, (_, i) => (
              <HomeMasterCardSkeleton key={i} />
            ))}
          </div>
        )}

        {!isLoading && allMasters.length > 0 && (
          <>
            <MobileCarousel showArrows showDots>
              {allMasters.map((master, i) => (
                <HomeMasterCard key={master.id} master={master} index={i} />
              ))}
            </MobileCarousel>

            <div className="mt-8 flex justify-center sm:mt-10">
              <Link
                href="/masters"
                className="group inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-8 py-3 text-sm font-semibold text-primary transition-all hover:bg-primary/10 hover:scale-[1.02] active:scale-[0.98]"
              >
                Все мастера
                <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
          </>
        )}
      </div>
    </section>
  )
}
