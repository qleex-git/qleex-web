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

export function RecommendedSection({ page, onPageChange, totalPages: _externalTotal }: RecommendedSectionProps) {
  const { selectedCity } = useCityStore()
  const { data: masters, isLoading } = useMastersList({ city: selectedCity.name, sort: 'RATING' })

  const allMasters = useMemo(() => masters ?? [], [masters])

  return (
    <section className="pb-16 pt-4 sm:pb-24">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <h2 className="mb-8 font-display text-2xl font-semibold text-foreground sm:mb-10 sm:text-3xl">
          Рекомендуемые
        </h2>

        {isLoading && (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }, (_, i) => (
              <HomeMasterCardSkeleton key={i} />
            ))}
          </div>
        )}

        {!isLoading && allMasters.length === 0 && (
          <p className="py-12 text-center text-text-muted">
            Мастера скоро появятся
          </p>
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
