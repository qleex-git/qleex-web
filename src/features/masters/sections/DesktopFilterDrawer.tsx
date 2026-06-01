'use client'

import { cn } from '@/lib/utils'
import { MapPin, X } from 'lucide-react'
import { SORT_OPTIONS, GEO_SORT, CATEGORY_OPTIONS } from '@/features/masters/constants'
import { CatalogDateFilter } from '@/features/masters/sections/CatalogDateFilter'
import type { MasterFilters } from '@/hooks/useMasters'
import type { MasterSort } from '@/types/api'

interface DesktopFilterDrawerProps {
  readonly open: boolean
  readonly onClose: () => void
  readonly filters: MasterFilters
  readonly onFilterChange: (update: Partial<MasterFilters>) => void
  readonly onFilterReset: () => void
  readonly hasGeo: boolean
  readonly nearbyActive: boolean
  readonly onNearbyToggle: () => void
  readonly availabilityEnabled?: boolean
  readonly onDateChange?: (date: string | undefined) => void
  readonly onTimesOfDayChange?: (tods: string[]) => void
}

const EARLIEST_SORT: { value: MasterSort; label: string } = { value: 'EARLIEST_AVAILABLE', label: 'Ближайшие' }

export function DesktopFilterDrawer({
  open,
  onClose,
  filters,
  onFilterChange,
  onFilterReset,
  hasGeo,
  nearbyActive,
  onNearbyToggle,
  availabilityEnabled,
  onDateChange,
  onTimesOfDayChange,
}: DesktopFilterDrawerProps) {
  if (!open) return null

  const sortOptions = [
    ...SORT_OPTIONS,
    ...(hasGeo ? [GEO_SORT] : []),
    ...(filters.availableDate ? [EARLIEST_SORT] : []),
  ]
  const currentSort = filters.sort ?? 'DEFAULT'
  const showDate = availabilityEnabled && onDateChange && onTimesOfDayChange

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Фильтры">
      {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events */}
      <div
        className="absolute inset-0"
        style={{
          background: 'linear-gradient(180deg, rgba(var(--raw-violet-rgb), 0.08) 0%, rgba(0,0,0,0.45) 100%)',
          backdropFilter: 'blur(4px)',
          animation: 'vanityOverlayIn 0.3s ease-out',
        }}
        onClick={onClose}
      />

      <div
        className="absolute inset-x-0 bottom-0 mx-auto max-w-5xl"
        style={{ animation: 'vanitySlideUp 0.45s cubic-bezier(0.16, 1, 0.3, 1)' }}
      >
        <div className="flex justify-center pb-1">
          <div
            className="h-[3px] w-24 rounded-full"
            style={{ background: 'linear-gradient(90deg, transparent 0%, var(--raw-gold) 30%, var(--raw-gold) 70%, transparent 100%)' }}
          />
        </div>

        <div
          className="overflow-hidden rounded-t-[28px] border-x border-t border-white/40"
          style={{
            background: 'linear-gradient(180deg, rgba(255,255,255,0.97) 0%, rgba(255,255,255,0.93) 100%)',
            backdropFilter: 'blur(40px) saturate(1.4)',
            boxShadow: '0 -20px 80px -12px rgba(var(--raw-violet-rgb), 0.15), 0 -4px 24px -8px rgba(0,0,0,0.08)',
          }}
        >
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-32 rounded-t-[28px] opacity-60"
            style={{ background: 'radial-gradient(ellipse 80% 100% at 50% 0%, rgba(var(--raw-violet-rgb), 0.06) 0%, transparent 70%)' }}
          />

          <div className="relative flex items-end justify-between px-10 pb-6 pt-7">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-text-muted">Каталог мастеров</p>
              <h2 className="mt-1 font-display text-[26px] font-semibold leading-none text-foreground">Фильтры</h2>
            </div>
            <button
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-border-interactive bg-white/80 text-text-muted transition-all duration-200 hover:border-border-focus hover:bg-surface-tinted hover:text-text-deep"
              aria-label="Закрыть"
            >
              <X size={16} />
            </button>
          </div>

          <div className="flex items-center gap-4 px-10">
            <div className="h-px flex-1" style={{ background: 'linear-gradient(90deg, rgba(var(--raw-gold-rgb), 0.35), rgba(var(--raw-gold-rgb), 0.08) 80%, transparent)' }} />
            <div className="h-1 w-1 rounded-full" style={{ background: 'rgba(var(--raw-gold-rgb), 0.5)' }} />
            <div className="h-px flex-1" style={{ background: 'linear-gradient(270deg, rgba(var(--raw-gold-rgb), 0.35), rgba(var(--raw-gold-rgb), 0.08) 80%, transparent)' }} />
          </div>

          {showDate && (
            <div className="relative px-10 pt-7">
              <CatalogDateFilter
                date={filters.availableDate}
                timesOfDay={filters.timesOfDay ?? []}
                onDateChange={onDateChange}
                onTimesOfDayChange={onTimesOfDayChange}
              />
            </div>
          )}

          <div className="relative grid grid-cols-[200px_1fr_240px] gap-8 px-10 py-7">
            <div>
              <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-text-muted">Сортировка</p>
              <div className="flex flex-col gap-0.5">
                {sortOptions.map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => onFilterChange({ sort: opt.value })}
                    className={cn(
                      'flex items-center gap-2 rounded-xl px-3 py-2 text-[13px] font-medium transition-all duration-200',
                      currentSort === opt.value
                        ? 'bg-primary text-white'
                        : 'text-text-secondary hover:bg-surface-tinted hover:text-foreground',
                    )}
                  >
                    {opt.value === 'DISTANCE' && <MapPin size={13} />}
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-text-muted">Категория</p>
              <div className="flex flex-wrap gap-2">
                {CATEGORY_OPTIONS.filter((c) => c.value !== 'OTHER').map((cat) => {
                  const isActive = filters.category === cat.value
                  return (
                    <button
                      key={cat.value}
                      onClick={() => onFilterChange({ category: isActive ? undefined : cat.value })}
                      className={cn(
                        'rounded-full border px-3.5 py-2.5 text-[13px] font-medium transition-all duration-200',
                        isActive
                          ? 'border-border-focus bg-surface-tinted text-primary'
                          : 'border-border-interactive bg-white text-text-deep hover:border-border-focus hover:bg-surface-tinted hover:shadow-sm',
                      )}
                    >
                      {cat.label}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="space-y-5">
              <div>
                <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-text-muted">Цена</p>
                <div className="flex items-center gap-2">
                  <div className="flex-1">
                    <label htmlFor="desktop-filter-price-min" className="mb-1 block text-[11px] text-text-muted">
                      от
                      <input
                        id="desktop-filter-price-min"
                        type="number" min={0} placeholder="0"
                        aria-label="Минимальная цена"
                        value={filters.priceMin ?? ''}
                        onChange={(e) => onFilterChange({ priceMin: e.target.value ? Number(e.target.value) : undefined })}
                        className="mt-1 h-10 w-full rounded-xl border border-border-interactive bg-surface-base px-3 text-[14px] font-medium text-foreground outline-none transition-all focus:border-border-focus focus:shadow-[0_0_0_3px_rgba(var(--raw-violet-rgb),0.06)] placeholder:text-text-placeholder"
                      />
                    </label>
                  </div>
                  <span className="mt-5 text-text-muted">—</span>
                  <div className="flex-1">
                    <label htmlFor="desktop-filter-price-max" className="mb-1 block text-[11px] text-text-muted">
                      до
                      <input
                        id="desktop-filter-price-max"
                        type="number" min={0} placeholder="∞"
                        aria-label="Максимальная цена"
                        value={filters.priceMax ?? ''}
                        onChange={(e) => onFilterChange({ priceMax: e.target.value ? Number(e.target.value) : undefined })}
                        className="mt-1 h-10 w-full rounded-xl border border-border-interactive bg-surface-base px-3 text-[14px] font-medium text-foreground outline-none transition-all focus:border-border-focus focus:shadow-[0_0_0_3px_rgba(var(--raw-violet-rgb),0.06)] placeholder:text-text-placeholder"
                      />
                    </label>
                  </div>
                  <span className="mt-5 text-[13px] text-text-muted">₽</span>
                </div>
              </div>
              <div className="border-t border-border-rest pt-4">
                <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-text-muted">Быстрые фильтры</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => onFilterChange({ minRating: filters.minRating ? undefined : 4 })}
                    className={cn(
                      'flex items-center gap-1.5 rounded-full border px-3.5 py-2.5 text-[13px] font-medium transition-all duration-200',
                      filters.minRating
                        ? 'border-border-gold bg-surface-gold text-text-gold'
                        : 'border-border-interactive bg-white text-text-secondary hover:border-border-focus hover:bg-surface-tinted',
                    )}
                  >
                    4+
                    <svg width="12" height="12" viewBox="0 0 14 14" className="fill-accent"><path d="M7 1.5l1.6 3.3 3.6.5-2.6 2.5.6 3.6L7 9.7l-3.2 1.7.6-3.6-2.6-2.5 3.6-.5L7 1.5z" /></svg>
                  </button>
                  <button
                    onClick={() => onFilterChange({ availableToday: filters.availableToday ? undefined : true })}
                    className={cn(
                      'rounded-full border px-3.5 py-2.5 text-[13px] font-medium transition-all duration-200',
                      filters.availableToday
                        ? 'border-border-focus bg-surface-tinted text-primary'
                        : 'border-border-interactive bg-white text-text-secondary hover:border-border-focus hover:bg-surface-tinted',
                    )}
                  >
                    Сегодня
                  </button>
                  {hasGeo && (
                    <button
                      onClick={onNearbyToggle}
                      className={cn(
                        'flex items-center gap-1.5 rounded-full border px-3.5 py-2.5 text-[13px] font-medium transition-all duration-200',
                        nearbyActive
                          ? 'border-border-focus bg-surface-tinted text-primary'
                          : 'border-border-interactive bg-white text-text-secondary hover:border-border-focus hover:bg-surface-tinted',
                      )}
                    >
                      <MapPin size={13} />
                      Поблизости
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between border-t px-10 py-5" style={{ borderColor: 'rgba(var(--raw-violet-rgb), 0.06)' }}>
            <button
              onClick={() => { onFilterReset(); onClose() }}
              className="text-[13px] font-medium text-text-muted transition-colors hover:text-primary hover:underline"
            >
              Сбросить фильтры
            </button>
            <button
              onClick={onClose}
              className={cn(
                'group relative overflow-hidden rounded-2xl px-10 py-3.5 text-[15px] font-bold text-white',
                'transition-all duration-300',
                'hover:shadow-[0_8px_32px_rgba(var(--raw-violet-rgb),0.35)]',
                'active:scale-[0.98]',
              )}
              style={{ background: 'linear-gradient(135deg, var(--raw-violet) 0%, color-mix(in srgb, var(--raw-violet), var(--raw-gold) 12%) 100%)' }}
            >
              <div className="absolute inset-0 translate-x-[-100%] bg-gradient-to-r from-transparent via-white/[0.08] to-transparent transition-transform duration-700 group-hover:translate-x-[100%]" />
              <span className="relative">Показать результаты</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
