'use client'

/* eslint-disable @next/next/no-img-element --
 * User-uploaded avatars/portfolio photos served from backend. Migrate to
 * next/image once the backend image hostname is added to next.config.ts
 * remotePatterns (currently only localhost is whitelisted).
 */

import Link from 'next/link'
import { MASTER_GRADIENTS } from '@/features/home/constants'
import { MobileCarousel } from '@/components/shared/MobileCarousel'
import { useMastersList } from '@/hooks/useMasters'
import { useCityStore } from '@/stores/city'
import type { MasterProfileSummary } from '@/types/api'

interface NewMastersSectionProps {
  readonly masters?: MasterProfileSummary[]
  readonly mastersLoading?: boolean
  readonly selectedCityId?: string
}

export function NewMastersSection({ masters: mastersProp, mastersLoading: mastersLoadingProp, selectedCityId: selectedCityIdProp }: NewMastersSectionProps) {
  const { selectedCity } = useCityStore()
  const { data: fetchedMasters, isLoading: fetchLoading } = useMastersList({ sort: 'NEWEST' })

  const masters = mastersProp ?? (fetchedMasters?.slice(0, 6) ?? [])
  const mastersLoading = mastersLoadingProp ?? fetchLoading
  const selectedCityId = selectedCityIdProp ?? selectedCity.id

  const isEmpty = !mastersLoading && masters.length === 0

  return (
    <section className="pb-16 sm:pb-24">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="flex items-center justify-between mb-8 sm:mb-10">
          <h2 className="font-display text-2xl font-semibold text-foreground sm:text-3xl">
            Новые мастера
          </h2>
          {masters.length > 0 && (
            <Link
              href={`/masters?sort=NEWEST&city=${selectedCityId}`}
              className="hidden md:inline-flex text-[13px] font-medium text-primary hover:underline"
            >
              Все мастера →
            </Link>
          )}
        </div>

        {isEmpty ? (
          <div className="relative">
            <div className="pointer-events-none grid select-none grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3" style={{ filter: 'blur(6px)', opacity: 0.5 }}>
              {MASTER_GRADIENTS.map((g, i) => (
                <div key={i} className="flex flex-col overflow-hidden rounded-2xl bg-white" style={{ border: '1px solid var(--q-border-rest)' }}>
                  <div className="h-36 sm:h-40" style={{ background: g }} />
                  <div className="p-5">
                    <div className="h-4 w-28 rounded-full bg-border-interactive" />
                    <div className="mt-2 h-3 w-20 rounded-full bg-border-rest" />
                    <div className="mt-2 h-3 w-16 rounded-full bg-border-rest" />
                  </div>
                </div>
              ))}
            </div>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <p className="font-display text-lg font-semibold text-foreground">
                Совсем скоро здесь появятся мастера
              </p>
              <p className="mt-2 text-sm text-text-secondary">Мы подбираем лучших специалистов вашего города</p>
            </div>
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
                href={`/masters?sort=NEWEST&city=${selectedCityId}`}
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
        {m.avatarUrl ? (
          <img src={m.avatarUrl} alt={m.displayName} className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
        ) : (
          <div className="absolute inset-0 transition-transform duration-500 group-hover:scale-105" style={{ background: MASTER_GRADIENTS[i % MASTER_GRADIENTS.length] }} />
        )}
        <span className="absolute right-3 top-3 rounded-full bg-white/20 px-2.5 py-1 text-[10px] font-bold text-white/90 backdrop-blur-sm">NEW</span>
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
