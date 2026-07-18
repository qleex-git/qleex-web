'use client'

import { Fragment, useMemo } from 'react'
import Image from 'next/image'
import { cn } from '@/lib/utils'
import { Clock, Check } from 'lucide-react'
import { getCategoryLabel, SERVICE_CATEGORY_VALUES } from '@/lib/categories'
import type { ServiceCategory, PortfolioPhoto } from '@/types/api'

/** Max portfolio thumbnails shown inline under a service (C2 — shoppable preview). */
const MAX_SERVICE_THUMBS = 4

/* ── Types ────────────────────────────────────────────────────────── */

interface ServiceVariant {
  id: string
  name: string
  price: number
  durationMinutes: number
}

interface Service {
  id: string
  title: string
  price: number
  durationMinutes: number
  description?: string
  active: boolean
  category?: ServiceCategory
  variants?: ServiceVariant[]
}

interface ServicesSectionProps {
  readonly services: Service[]
  readonly selectedServiceId?: string | null
  readonly onSelectService?: (serviceId: string) => void
  /**
   * Per-service «Записаться» CTA. Tapping it books THAT specific service in one
   * tap (preselects it → the booking sheet skips the service-picker step). When
   * omitted, no per-row CTA renders and the card only toggles selection.
   */
  readonly onBookService?: (serviceId: string) => void
  /**
   * The master's portfolio (already loaded on the profile — no extra request).
   * Photos tagged with a serviceId render as a thumbnail preview under that
   * service, so the menu doubles as a shoppable gallery (C2).
   */
  readonly portfolio?: PortfolioPhoto[]
}

/* ── Duration formatter ───────────────────────────────────────────── */

function formatDuration(mins: number): string {
  if (mins < 60) return `${mins} мин`
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return m > 0 ? `${h} ч ${m} мин` : `${h} ч`
}

/* ── Category grouping ────────────────────────────────────────────── */

interface ServiceGroup {
  category?: ServiceCategory
  services: Service[]
}

// Bucket by category in canonical order (services без категории — последним
// бакетом без заголовка). Внутри бакета сохраняется порядок мастера
// (sortOrder). Consecutive-run группировка тут не годится: услуги приходят в
// drag-порядке мастера, и при чередовании категорий заголовки дублировались
// бы, а услуга без категории визуально прилипала к предыдущей группе.
function groupByCategory(services: Service[]): ServiceGroup[] {
  const buckets = new Map<ServiceCategory | undefined, Service[]>()
  for (const s of services) {
    const key = s.category
    const bucket = buckets.get(key)
    if (bucket) bucket.push(s)
    else buckets.set(key, [s])
  }
  const groups: ServiceGroup[] = []
  for (const value of SERVICE_CATEGORY_VALUES) {
    const bucket = buckets.get(value)
    if (bucket) groups.push({ category: value, services: bucket })
  }
  const uncategorized = buckets.get(undefined)
  if (uncategorized) groups.push({ category: undefined, services: uncategorized })
  return groups
}

/* ── Component ────────────────────────────────────────────────────── */

export function ServicesSection({ services, selectedServiceId, onSelectService, onBookService, portfolio }: ServicesSectionProps) {
  const activeServices = services.filter(s => s.active)

  // Group portfolio photos by the service they were tagged with (shoppable preview).
  // Only APPROVED photos — the public profile DTO still carries PENDING ones, and the
  // booking flow must not surface unmoderated images.
  const photosByService = useMemo(() => {
    const map = new Map<string, PortfolioPhoto[]>()
    for (const p of portfolio ?? []) {
      if (!p.serviceId || p.moderationStatus !== 'APPROVED') continue
      const arr = map.get(p.serviceId)
      if (arr) arr.push(p)
      else map.set(p.serviceId, [p])
    }
    return map
  }, [portfolio])

  if (activeServices.length === 0) {
    return (
      <section className="py-6">
        <h2 className="font-display text-[20px] font-semibold text-foreground">Услуги</h2>
        <p className="mt-4 text-center text-[14px] text-text-muted">Нет доступных услуг</p>
      </section>
    )
  }

  return (
    <section className="py-6 sm:py-8">
      <h2 className="font-display text-[20px] font-semibold text-foreground sm:text-[22px]">
        Услуги
      </h2>

      <div className="mt-5 space-y-3">
        {groupByCategory(activeServices).map((group, gi, groups) => (
          <Fragment key={`${group.category ?? 'uncategorized'}-${gi}`}>
            {/* Без категории + есть категоризированные группы → нейтральный
                заголовок, иначе хвост визуально прилип бы к последней категории.
                Если ВСЕ услуги без категории — заголовков нет вовсе (как раньше). */}
            {(group.category || groups.length > 1) && (
              <p
                data-testid="service-category-label"
                className={cn(
                  'text-[11px] font-semibold uppercase tracking-[0.08em] text-text-muted',
                  gi > 0 && 'pt-3',
                )}
              >
                {group.category ? getCategoryLabel(group.category) : 'Остальные услуги'}
              </p>
            )}
            {group.services.map((service) => {
              const isSelected = selectedServiceId === service.id
              const hasVariants = service.variants && service.variants.length > 0
              const servicePhotos = photosByService.get(service.id)

              return (
                <div
                  key={service.id}
                  className={cn(
                    'flex w-full flex-col gap-3 rounded-2xl border p-5',
                    'transition-all duration-200',
                    isSelected
                      ? 'border-primary bg-primary/5 shadow-sm'
                      : 'border-border-rest bg-card hover:border-border-interactive hover:shadow-sm',
                  )}
                >
                  <button
                    type="button"
                    onClick={() => onSelectService?.(service.id)}
                    aria-pressed={isSelected}
                    className={cn(
                      'flex w-full flex-col gap-3 text-left transition-transform duration-200 active:scale-[0.99]',
                      onSelectService ? 'cursor-pointer' : 'cursor-default',
                    )}
                  >
                  <div className="flex w-full items-start justify-between gap-4">
                  {/* Left — service info */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      {isSelected && (
                        <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary">
                          <Check size={12} className="text-white" />
                        </div>
                      )}
                      <h3 className={cn(
                        'font-display text-[15px] font-semibold leading-snug',
                        isSelected ? 'text-primary' : 'text-foreground',
                      )}>
                        {service.title}
                      </h3>
                    </div>
                    {service.description && (
                      <p className={cn(
                        'mt-1 line-clamp-2 text-[13px] leading-relaxed text-text-secondary',
                        isSelected && 'ml-7',
                      )}>
                        {service.description}
                      </p>
                    )}
                    <div className={cn(
                      'mt-2 flex items-center gap-1.5 text-[12px] text-text-muted',
                      isSelected && 'ml-7',
                    )}>
                      <Clock size={12} className="shrink-0" />
                      <span>{formatDuration(service.durationMinutes)}</span>
                    </div>

                    {/* Variants */}
                    {hasVariants && (
                      <div className={cn('mt-2 flex flex-wrap gap-1.5', isSelected && 'ml-7')}>
                        {service.variants!.map(v => (
                          <span
                            key={v.id}
                            className="rounded-lg bg-surface-tinted px-2 py-1 text-[11px] text-text-deep"
                          >
                            {v.name} · {v.price.toLocaleString('ru-RU')} ₽ · {formatDuration(v.durationMinutes)}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Right — price */}
                  <div className="shrink-0 pt-0.5">
                    <span className={cn(
                      'font-display text-[16px] font-bold',
                      isSelected ? 'text-primary' : 'text-primary',
                    )}>
                      {service.price > 0
                        ? `${service.price.toLocaleString('ru-RU')} ₽`
                        : 'Бесплатно'}
                    </span>
                  </div>
                  </div>

                  {/* C2 — shoppable portfolio preview: tapping the card still selects
                      the service (the thumbnails are decorative within the button). */}
                  {servicePhotos && servicePhotos.length > 0 && (
                    <div className="flex gap-1.5 overflow-x-auto scrollbar-none" data-testid={`service-portfolio-${service.id}`}>
                      {servicePhotos.slice(0, MAX_SERVICE_THUMBS).map((photo) => (
                        <Image
                          key={photo.id}
                          src={photo.thumbnailUrl ?? photo.mediumUrl ?? photo.url}
                          alt={`Пример работы: ${service.title}`}
                          width={64}
                          height={64}
                          className="h-16 w-16 shrink-0 rounded-xl object-cover ring-1 ring-border-rest/60"
                        />
                      ))}
                      {servicePhotos.length > MAX_SERVICE_THUMBS && (
                        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-surface-tinted text-[12px] font-semibold text-text-muted">
                          +{servicePhotos.length - MAX_SERVICE_THUMBS}
                        </div>
                      )}
                    </div>
                  )}
                  </button>

                  {onBookService && (
                    <button
                      type="button"
                      onClick={() => onBookService(service.id)}
                      className="mt-1 w-full rounded-xl bg-primary px-4 py-2.5 text-center text-[14px] font-semibold text-primary-foreground transition-colors hover:bg-primary/90 active:scale-[0.99]"
                    >
                      Записаться
                    </button>
                  )}
                </div>
              )
            })}
          </Fragment>
        ))}
      </div>
    </section>
  )
}
