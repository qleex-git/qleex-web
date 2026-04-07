'use client'

import { cn } from '@/lib/utils'
import { Clock, Check } from 'lucide-react'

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
  variants?: ServiceVariant[]
}

interface ServicesSectionProps {
  readonly services: Service[]
  readonly selectedServiceId?: string | null
  readonly onSelectService?: (serviceId: string) => void
}

/* ── Duration formatter ───────────────────────────────────────────── */

function formatDuration(mins: number): string {
  if (mins < 60) return `${mins} мин`
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return m > 0 ? `${h} ч ${m} мин` : `${h} ч`
}

/* ── Component ────────────────────────────────────────────────────── */

export function ServicesSection({ services, selectedServiceId, onSelectService }: ServicesSectionProps) {
  const activeServices = services.filter(s => s.active)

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
        {activeServices.map((service) => {
          const isSelected = selectedServiceId === service.id
          const hasVariants = service.variants && service.variants.length > 0

          return (
            <button
              key={service.id}
              onClick={() => onSelectService?.(service.id)}
              className={cn(
                'flex w-full items-start justify-between gap-4 rounded-2xl border p-5 text-left',
                'transition-all duration-200 active:scale-[0.99]',
                isSelected
                  ? 'border-primary bg-primary/5 shadow-sm'
                  : 'border-border-rest bg-white hover:border-border-interactive hover:shadow-sm',
                onSelectService && 'cursor-pointer',
              )}
            >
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
            </button>
          )
        })}
      </div>
    </section>
  )
}
