'use client'

// F101: migrated to `next/image` (prod hosts in next.config.ts remotePatterns).

import Image from 'next/image'
import Link from 'next/link'
import { MASTER_GRADIENTS } from '@/features/home/constants'
import { MasterCardPortfolio } from '@/components/shared/MasterCardPortfolio'
import { MobileCarousel } from '@/components/shared/MobileCarousel'
import { useMastersList } from '@/hooks/useMasters'
import { nbsp } from '@/lib/format'
import { useCityStore, findCityByToken } from '@/stores/city'
import type { MasterProfileSummary } from '@/types/api'

interface NewMastersSectionProps {
  readonly masters?: MasterProfileSummary[]
  readonly mastersLoading?: boolean
  readonly selectedCityId?: string
}

/* Same placeholder shape as RecommendedSection / CollectionsSection so
 * empty home page reads as one consistent "Скоро" treatment. Generic
 * category labels — never invent fake names. */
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

export function NewMastersSection({ masters: mastersProp, mastersLoading: mastersLoadingProp, selectedCityId: selectedCityIdProp }: NewMastersSectionProps) {
  const { selectedCity } = useCityStore()
  const { data: fetchedMasters, isLoading: fetchLoading } = useMastersList({ sort: 'NEWEST' })

  const masters = mastersProp ?? (fetchedMasters?.slice(0, 6) ?? [])
  const mastersLoading = mastersLoadingProp ?? fetchLoading
  // Catalog URLs use the city *slug* as the canonical token (the catalog and
  // TopBar write slugs). Resolve the incoming id-or-slug prop to a slug.
  const selectedCitySlug =
    (selectedCityIdProp ? findCityByToken(selectedCityIdProp)?.slug : undefined) ?? selectedCity.slug

  const isEmpty = !mastersLoading && masters.length === 0

  return (
    <section className="pb-16 sm:pb-24">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="flex items-center justify-between mb-8 sm:mb-10">
          <div className="flex items-center gap-3">
            <h2 className="font-display text-2xl font-semibold text-foreground sm:text-3xl">
              Новые мастера
            </h2>
            {isEmpty && (
              <span className="rounded-full bg-surface-tinted px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-text-muted">
                Скоро
              </span>
            )}
          </div>
          {masters.length > 0 && (
            <Link
              href={`/masters?sort=NEWEST&city=${selectedCitySlug}`}
              className="hidden md:inline-flex text-[13px] font-medium text-primary hover:underline"
            >
              Все мастера →
            </Link>
          )}
        </div>

        {isEmpty ? (
          <div
            className="pointer-events-none select-none grid grid-cols-1 gap-6 opacity-70 sm:grid-cols-2 lg:grid-cols-3"
            style={{ filter: 'blur(2px) grayscale(0.4)' }}
            aria-hidden="true"
          >
            {PLACEHOLDER_CARDS.map((c) => (
              <div
                key={c.label}
                className="flex flex-col overflow-hidden rounded-2xl border border-border-rest bg-white shadow-sm"
                aria-disabled="true"
              >
                <div className="relative h-36 sm:h-40" style={{ background: c.gradient }} />
                <div className="flex flex-1 flex-col p-5">
                  <h3 className="font-display text-base font-semibold text-foreground sm:text-lg">
                    {nbsp(c.label)}
                  </h3>
                  <p className="mt-1 text-xs text-text-muted">Скоро здесь будут мастера</p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <>
            <MobileCarousel showArrows showDots>
              {masters.map((m, i) => (
                <NewMasterCard key={m.id} master={m} index={i} />
              ))}
            </MobileCarousel>

            <div className="mt-4 md:hidden text-center">
              <Link
                href={`/masters?sort=NEWEST&city=${selectedCitySlug}`}
                className="text-[13px] font-medium text-primary hover:underline"
              >
                Все мастера →
              </Link>
            </div>
          </>
        )}
      </div>
    </section>
  )
}

function NewMasterCard({ master: m, index: i }: { master: MasterProfileSummary; index: number }) {
  const spec = m.services?.[0]?.title ?? ''

  return (
    <Link
      href={m.slug ? `/m/${m.slug}` : `/masters/${m.id}`}
      className="group flex flex-col overflow-hidden rounded-2xl bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg"
      style={{ border: '1px solid var(--q-border-rest)' }}
    >
      <div className="relative h-36 overflow-hidden sm:h-40">
        {/* Portfolio carousel (like the catalog card) → avatar → gradient. The
         * carousel is nested inside the section's MobileCarousel on mobile, so
         * isolateDrag keeps a photo swipe from also scrolling the section. */}
        {m.portfolioPreview && m.portfolioPreview.length > 0 ? (
          <MasterCardPortfolio
            photos={m.portfolioPreview}
            alt={m.displayName}
            isolateDrag
            sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 90vw"
          />
        ) : m.avatarUrl ? (
          <Image src={m.avatarUrl} alt={m.displayName} fill sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 90vw" className="object-cover transition-transform duration-500 group-hover:scale-105" />
        ) : (
          <div className="absolute inset-0 transition-transform duration-500 group-hover:scale-105" style={{ background: MASTER_GRADIENTS[i % MASTER_GRADIENTS.length] }} />
        )}
        <span className="pointer-events-none absolute right-3 top-3 z-10 rounded-full bg-black/30 px-2.5 py-1 text-[10px] font-bold text-white/95 backdrop-blur-sm">NEW</span>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold text-foreground sm:text-lg">{m.displayName}</h3>
            {spec && <p className="mt-0.5 text-xs font-medium text-primary">{spec}</p>}
            <p className="mt-1 text-xs text-text-muted">{m.city}</p>
          </div>
          <span className="mt-1 shrink-0 text-[11px] italic text-text-placeholder">Недавно на Qleex</span>
        </div>
      </div>
    </Link>
  )
}
