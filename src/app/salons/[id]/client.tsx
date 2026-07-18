'use client'

// F101: migrated to `next/image` (prod hosts in next.config.ts remotePatterns).

import { useState } from 'react'
import Image from 'next/image'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'next/navigation'
import { salonsApi } from '@/lib/api'
import { useSalonCatalog } from '@/hooks/useSalonBooking'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Building2, Users, Clock, Palmtree, Star } from 'lucide-react'

import { SalonBookingSheet } from '@/components/shared/SalonBookingSheet'
import { LocationCard } from '@/components/location/LocationCard'
import type { Location } from '@/lib/location/types'
import type { Salon, SalonCatalogService } from '@/types/api'
import type { SalonMasterData } from '@/lib/api'

function pluralMasters(n: number): string {
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return 'мастер'
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return 'мастера'
  return 'мастеров'
}

interface Props {
  salonId: string
  initialSalon: Salon
}

export function SalonDetailClient({ salonId, initialSalon }: Props) {
  const searchParams = useSearchParams()

  const { data: salon } = useQuery({
    queryKey: ['salon', salonId],
    queryFn: async () => {
      const r = await salonsApi.getById(salonId)
      if (!r.data.data) throw new Error('salon: empty response')
      return r.data.data
    },
    initialData: initialSalon,
    staleTime: 30_000,
  })

  const { data: salonMasters, isLoading: mastersLoading } = useQuery({
    queryKey: ['salon', salonId, 'public-masters'],
    queryFn: () => salonsApi.getPublicMasters(salonId).then((r) => r.data.data ?? []),
    enabled: !!salonId,
  })

  const { data: catalog, isLoading: catalogLoading } = useSalonCatalog(salonId)

  const [bookingService, setBookingService] = useState<string | null>(searchParams.get('service'))
  const [bookingMaster, setBookingMaster] = useState<string | null>(searchParams.get('master'))

  const s = salon ?? initialSalon

  return (
    <div
      className="min-h-dvh bg-surface-base"
      style={{ '--salon-color': s.primaryColor } as React.CSSProperties}
    >
      {/* Ambient gradient */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 h-72 -z-10"
        style={{ background: 'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(var(--raw-violet-rgb),0.08) 0%, transparent 70%)' }}
      />

      <div className="mx-auto max-w-2xl px-5 pt-10 pb-10 sm:px-8 lg:max-w-4xl">

        {/* ═══ HERO ═══ */}
        <div className="flex flex-col items-center text-center">
          {s.logoUrl ? (
            <Avatar className="h-20 w-20 rounded-2xl border-2 border-border-rest shadow-[var(--shadow-elevated)]">
              <AvatarImage src={s.logoUrl} alt={s.name} className="object-cover" />
              <AvatarFallback className="rounded-2xl bg-surface-tinted text-primary text-2xl font-bold">
                {s.name[0]}
              </AvatarFallback>
            </Avatar>
          ) : (
            <div className="flex h-20 w-20 items-center justify-center rounded-2xl border-2 border-border-rest bg-surface-tinted shadow-[var(--shadow-elevated)]">
              <Building2 size={28} className="text-primary" />
            </div>
          )}
          <h1 className="mt-4 font-display text-[24px] font-semibold text-foreground sm:text-[28px] max-w-full break-words">
            {s.name}
          </h1>
          {s.description && (
            <p className="mt-1.5 max-w-md text-[13px] text-foreground/50">{s.description}</p>
          )}
          <p className="mt-2 flex items-center gap-1.5 text-[13px] text-foreground/40">
            <Users size={14} className="shrink-0" />
            {s.masterCount} {pluralMasters(s.masterCount)}
          </p>
        </div>

        {/* ═══ LOCATION ═══ */}
        {salonHasLocation(s) && (
          <section className="mt-8">
            <h2 className="font-display text-[18px] font-semibold text-foreground mb-4">Адрес</h2>
            <LocationCard
              location={salonToPublicLocation(s)}
              context="salon_page"
              entityType="salon"
              entityId={s.id as string | undefined}
            />
          </section>
        )}

        {/* ═══ SERVICES ═══ */}
        <section className="mt-8">
          <h2 className="font-display text-[18px] font-semibold text-foreground mb-4">Услуги</h2>

          {catalogLoading && (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-16 rounded-2xl motion-shimmer" />)}
            </div>
          )}

          {!catalogLoading && catalog && catalog.length === 0 && (
            <p className="text-[13px] text-foreground/50 py-4">Услуги скоро появятся</p>
          )}

          {catalog && catalog.length > 0 && (
            <div className="space-y-2" data-testid="salon-services">
              {catalog.map((service) => (
                <ServiceCard
                  key={service.key}
                  service={service}
                  onBook={() => setBookingService(service.id)}
                />
              ))}
            </div>
          )}
        </section>

        {/* ═══ TEAM ═══ */}
        <section className="mt-8">
          <h2 className="font-display text-[18px] font-semibold text-foreground mb-4">Команда</h2>

          {mastersLoading && (
            <div className="flex gap-3 overflow-x-auto scrollbar-none pb-2">
              {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-20 w-20 shrink-0 rounded-2xl motion-shimmer" />)}
            </div>
          )}

          {!mastersLoading && salonMasters && salonMasters.length === 0 && (
            <p className="text-[13px] text-foreground/50 py-4">В салоне пока нет мастеров</p>
          )}

          {salonMasters && salonMasters.length > 0 && (
            <div className="flex gap-3 overflow-x-auto scrollbar-none pb-2" data-testid="salon-team">
              {salonMasters.map((m: SalonMasterData) => (
                <MiniMasterCard
                  key={m.id}
                  master={m}
                  onClick={() => setBookingMaster(m.id)}
                />
              ))}
            </div>
          )}
        </section>

        {/* ═══ BOOKING SHEET ═══ */}
        <SalonBookingSheet
          open={!!(bookingService || bookingMaster)}
          onOpenChange={(open) => { if (!open) { setBookingService(null); setBookingMaster(null) } }}
          salonId={salonId}
          salonName={s.name}
          initialServiceId={bookingService}
          initialMasterId={bookingMaster}
        />
      </div>
    </div>
  )
}

function ServiceCard({ service, onBook }: { service: SalonCatalogService; onBook: () => void }) {
  const priceFrom = (service.minPriceKopecks / 100).toLocaleString('ru-RU')
  const isSinglePrice = service.minPriceKopecks === service.maxPriceKopecks

  return (
    <div className="flex items-center justify-between rounded-2xl border border-border-rest bg-card p-4 transition-all hover:shadow-[var(--shadow-elevated)]">
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-medium text-foreground truncate">{service.name}</p>
        <div className="flex items-center gap-2 mt-0.5 text-[12px] text-foreground/50">
          <span>{isSinglePrice ? `${priceFrom} ₽` : `от ${priceFrom} ₽`}</span>
          <span className="flex items-center gap-0.5"><Clock size={10} /> {service.minDurationMinutes} мин</span>
          <span>{service.masterCount} {pluralMasters(service.masterCount)}</span>
        </div>
      </div>
      <button
        onClick={onBook}
        className="inline-flex min-h-[var(--tap)] shrink-0 items-center justify-center rounded-full bg-primary px-4 py-2 text-[13px] font-bold text-white transition-all hover:bg-primary/90"
      >
        Записаться
      </button>
    </div>
  )
}

function MiniMasterCard({ master, onClick }: { master: SalonMasterData; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex shrink-0 flex-col items-center gap-1.5 rounded-2xl border border-border-rest bg-card p-3 w-20 transition-all hover:shadow-[var(--shadow-elevated)]"
    >
      {master.avatarUrl ? (
        <Image src={master.avatarUrl} alt="" width={40} height={40} className="h-10 w-10 rounded-full object-cover" />
      ) : (
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-tinted text-[12px] font-semibold text-foreground/50">
          {master.displayName.charAt(0)}
        </div>
      )}
      <p className="text-[11px] font-medium text-foreground truncate w-full text-center">{master.displayName}</p>
      {master.rating != null && (
        <span className="flex items-center gap-0.5 text-[10px] font-medium text-foreground/60" aria-label={`Рейтинг ${master.rating.toFixed(1)}`}>
          <Star size={9} className="fill-accent text-accent" />
          {master.rating.toFixed(1)}
          {master.reviewCount ? <span className="text-foreground/40">·{master.reviewCount}</span> : null}
        </span>
      )}
      {master.onVacation && (
        <span className="flex items-center gap-0.5 text-[11px] text-accent">
          <Palmtree size={9} /> Отпуск
        </span>
      )}
    </button>
  )
}

/**
 * True when the salon carries a usable address for the public LocationCard.
 * We need at minimum a text address; lat/lng improve the card (render
 * thumbnail + route button) but are not required.
 */
function salonHasLocation(s: Salon): boolean {
  return !!s.address && s.address.trim().length > 0
}

/**
 * Narrow the Salon row into the public-facing Location shape. Salons
 * default to `EXACT` precision — they're public businesses — so
 * `isPubliclyVisible` + `isRouteSafeToOpen` are both true when
 * coordinates are present.
 */
function salonToPublicLocation(s: Salon): Location {
  const hasCoords = s.latitude != null && s.longitude != null
  return {
    displayAddress: s.address ?? '',
    shortAddress: s.shortAddress ?? undefined,
    lat: s.latitude ?? undefined,
    lng: s.longitude ?? undefined,
    precisionLevel: s.precisionLevel ?? 'EXACT',
    placeLabel: 'SALON',
    geoSource: 'DADATA', // display-side default; server-side source isn't needed on the client
    landmarkFallback: s.landmark ?? undefined,
    isRouteSafeToOpen: hasCoords,
    isPubliclyVisible: true,
  }
}
