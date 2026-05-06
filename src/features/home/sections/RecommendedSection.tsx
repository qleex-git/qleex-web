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

/* ── Empty-state placeholders ────────────────────────────────────────
 * Shown when the recommendations API returns no masters (city has no
 * supply yet, system not seeded, etc). Same blurred / non-interactive
 * treatment as the Подборки section. Each placeholder shows a generic
 * service category instead of a master name — we don't want to invent
 * fake people, but still need the layout to fill three card slots so
 * the home page rhythm is preserved. */
const PLACEHOLDER_CARDS = [
  {
    label: 'Стрижки и&nbsp;окрашивание',
    gradient: 'linear-gradient(135deg, var(--raw-violet) 0%, #A78BFA 100%)',
  },
  {
    label: 'Маникюр и&nbsp;педикюр',
    gradient: 'linear-gradient(135deg, var(--raw-gold) 0%, #F0D78C 100%)',
  },
  {
    label: 'Уход и&nbsp;косметология',
    gradient: 'linear-gradient(135deg, #9333EA 0%, #C084FC 100%)',
  },
] as const

function PlaceholderCard({ label, gradient }: { label: string; gradient: string }) {
  return (
    <div
      className="flex flex-col overflow-hidden rounded-2xl border border-border-rest bg-white shadow-sm"
      aria-disabled="true"
    >
      <div className="relative h-40 sm:h-44" style={{ background: gradient }} />
      <div className="flex flex-1 flex-col p-5">
        <h3
          className="font-display text-base font-semibold text-foreground sm:text-lg"
          dangerouslySetInnerHTML={{ __html: label }}
        />
        <p className="mt-1 text-xs text-text-muted">Скоро здесь будут мастера</p>
      </div>
    </div>
  )
}

export function RecommendedSection({}: RecommendedSectionProps) {
  const { selectedCity } = useCityStore()
  const { data: masters, isLoading } = useMastersList({ city: selectedCity.name, sort: 'RATING' })

  const allMasters = useMemo(() => masters ?? [], [masters])

  return (
    <section className="pb-16 pt-4 sm:pb-24">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="mb-8 flex items-center gap-3 sm:mb-10">
          <h2 className="font-display text-2xl font-semibold text-foreground sm:text-3xl">
            Рекомендуемые
          </h2>
          {!isLoading && allMasters.length === 0 && (
            <span className="rounded-full bg-surface-tinted px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-text-muted">
              Скоро
            </span>
          )}
        </div>

        {isLoading && (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }, (_, i) => (
              <HomeMasterCardSkeleton key={i} />
            ))}
          </div>
        )}

        {!isLoading && allMasters.length === 0 && (
          <div
            className="pointer-events-none select-none grid grid-cols-1 gap-6 opacity-70 sm:grid-cols-2 lg:grid-cols-3"
            style={{ filter: 'blur(2px) grayscale(0.4)' }}
            aria-hidden="true"
          >
            {PLACEHOLDER_CARDS.map((c) => (
              <PlaceholderCard key={c.label} label={c.label} gradient={c.gradient} />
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
