'use client'

import { cn } from '@/lib/utils'
import { MapPin } from 'lucide-react'
import type { MasterSort } from '@/types/api'
import type { MasterFilters } from '@/hooks/useMasters'
import { SORT_OPTIONS, GEO_SORT } from '@/features/masters/constants'
import { CATEGORY_OPTIONS } from '@/lib/categories'
import { SPECIALIZATIONS_BY_CATEGORY } from '@/lib/master-specializations'
import { CatalogDateFilter } from '@/features/masters/sections/CatalogDateFilter'

/* ── Types ────────────────────────────────────────────────────────── */

interface CatalogFiltersProps {
  readonly filters: MasterFilters
  readonly onChange: (update: Partial<MasterFilters>) => void
  readonly onReset: () => void
  readonly hasGeo?: boolean
  readonly onNearbyToggle?: () => void
  /** Slot-accurate availability UI (date + time-of-day). Off → section hidden. */
  readonly availabilityEnabled?: boolean
  readonly onDateChange?: (date: string | undefined) => void
  readonly onTimesOfDayChange?: (tods: string[]) => void
}

const EARLIEST_SORT: { value: MasterSort; label: string } = { value: 'EARLIEST_AVAILABLE', label: 'Ближайшие' }

/* ── Helper ───────────────────────────────────────────────────────── */

function hasActiveFilters(f: MasterFilters): boolean {
  return !!(
    (f.sort && f.sort !== 'DEFAULT') ||
    f.category ||
    f.specialization ||
    f.priceMin ||
    f.priceMax ||
    f.minRating ||
    f.availableToday ||
    f.latitude
  )
}

/* ── Component ────────────────────────────────────────────────────── */

export function CatalogFilters({ filters, onChange, onReset, hasGeo, onNearbyToggle, availabilityEnabled, onDateChange, onTimesOfDayChange }: CatalogFiltersProps) {
  const sortOptions = [
    ...SORT_OPTIONS,
    ...(hasGeo ? [GEO_SORT] : []),
    // "Ближайшие" (earliest available) ranks by free-slot time — only valid
    // when a date is selected.
    ...(filters.availableDate ? [EARLIEST_SORT] : []),
  ]
  const currentSort = filters.sort ?? 'DEFAULT'
  const showDate = availabilityEnabled && onDateChange && onTimesOfDayChange

  return (
    <div className="space-y-6">
      {/* ── Date + time-of-day (availability) ── */}
      {showDate && (
        <>
          <CatalogDateFilter
            date={filters.availableDate}
            timesOfDay={filters.timesOfDay ?? []}
            onDateChange={onDateChange}
            onTimesOfDayChange={onTimesOfDayChange}
          />
          <div className="border-t border-border-rest" />
        </>
      )}

      {/* ── Sort — radio pills (vertical) ── */}
      <div>
        <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-text-muted">
          Сортировка
        </p>
        <div className="-mx-1 flex flex-col gap-0.5">
          {sortOptions.map((opt) => (
            <button
              key={opt.value}
              onClick={() => onChange({ sort: opt.value })}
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

      {/* ── Divider ── */}
      <div className="border-t border-border-rest" />

      {/* ── Category — toggle pills (wrap, matching homepage chip pattern) ── */}
      <div>
        <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-text-muted">
          Категория
        </p>
        <div className="flex flex-wrap gap-2">
          {CATEGORY_OPTIONS.map((cat) => {
            const isActive = filters.category === cat.value
            return (
              <button
                key={cat.value}
                onClick={() => onChange({ category: isActive ? undefined : cat.value, specialization: undefined })}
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

      {/* ── Specialization — sub-skills of the selected category (single-select) ── */}
      {filters.category && SPECIALIZATIONS_BY_CATEGORY[filters.category]?.length > 0 && (
        <div>
          <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-text-muted">
            Специализация
          </p>
          <div className="flex flex-wrap gap-2">
            {SPECIALIZATIONS_BY_CATEGORY[filters.category].map((opt) => {
              const isActive = filters.specialization === opt.key
              return (
                <button
                  key={opt.key}
                  onClick={() => onChange({ specialization: isActive ? undefined : opt.key })}
                  className={cn(
                    'rounded-full border px-3.5 py-2.5 text-[13px] font-medium transition-all duration-200',
                    isActive
                      ? 'border-border-focus bg-surface-tinted text-primary'
                      : 'border-border-interactive bg-white text-text-deep hover:border-border-focus hover:bg-surface-tinted hover:shadow-sm',
                  )}
                >
                  {opt.label}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* ── Divider ── */}
      <div className="border-t border-border-rest" />

      {/* ── Price range ── */}
      <div>
        <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-text-muted">
          Цена
        </p>
        <div className="flex items-center gap-3">
          <div className="flex-1">
            <label htmlFor="catalog-price-min" className="mb-1 block text-[11px] text-text-muted">
              от
              <input
                id="catalog-price-min"
                type="number"
                aria-label="Минимальная цена"
                min={0}
                placeholder="0"
                value={filters.priceMin ?? ''}
                onChange={(e) => onChange({ priceMin: e.target.value ? Number(e.target.value) : undefined })}
                className="mt-1 h-10 w-full rounded-xl border border-border-interactive bg-surface-base px-3 text-[14px] font-medium text-foreground outline-none transition-all focus:border-border-focus focus:shadow-[0_0_0_3px_rgba(var(--raw-violet-rgb),0.06)] placeholder:text-text-placeholder"
              />
            </label>
          </div>
          <span className="mt-5 text-text-muted">—</span>
          <div className="flex-1">
            <label htmlFor="catalog-price-max" className="mb-1 block text-[11px] text-text-muted">
              до
              <input
                id="catalog-price-max"
                type="number"
                aria-label="Максимальная цена"
                min={0}
                placeholder="∞"
                value={filters.priceMax ?? ''}
                onChange={(e) => onChange({ priceMax: e.target.value ? Number(e.target.value) : undefined })}
                className="mt-1 h-10 w-full rounded-xl border border-border-interactive bg-surface-base px-3 text-[14px] font-medium text-foreground outline-none transition-all focus:border-border-focus focus:shadow-[0_0_0_3px_rgba(var(--raw-violet-rgb),0.06)] placeholder:text-text-placeholder"
              />
            </label>
          </div>
          <span className="mt-5 text-[13px] text-text-muted">₽</span>
        </div>
      </div>

      {/* ── Divider ── */}
      <div className="border-t border-border-rest" />

      {/* ── Quick toggles ── */}
      <div>
        <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-text-muted">
          Фильтры
        </p>
        <div className="flex flex-wrap gap-2">
          {/* Rating 4+ */}
          <button
            onClick={() => onChange({ minRating: filters.minRating ? undefined : 4 })}
            className={cn(
              'flex items-center gap-1.5 rounded-full border px-3.5 py-2.5 text-[13px] font-medium transition-all duration-200',
              filters.minRating
                ? 'border-border-gold bg-surface-gold text-text-gold'
                : 'border-border-interactive bg-white text-text-secondary hover:border-border-focus hover:bg-surface-tinted',
            )}
          >
            4+
            <svg width="12" height="12" viewBox="0 0 14 14" className="fill-accent">
              <path d="M7 1.5l1.6 3.3 3.6.5-2.6 2.5.6 3.6L7 9.7l-3.2 1.7.6-3.6-2.6-2.5 3.6-.5L7 1.5z" />
            </svg>
          </button>

          {/* Available today */}
          <button
            onClick={() => onChange({ availableToday: filters.availableToday ? undefined : true })}
            className={cn(
              'rounded-full border px-3.5 py-2.5 text-[13px] font-medium transition-all duration-200',
              filters.availableToday
                ? 'border-border-focus bg-surface-tinted text-primary'
                : 'border-border-interactive bg-white text-text-secondary hover:border-border-focus hover:bg-surface-tinted',
            )}
          >
            Сегодня
          </button>

          {/* Nearby */}
          {hasGeo && onNearbyToggle && (
            <button
              onClick={onNearbyToggle}
              className={cn(
                'flex items-center gap-1.5 rounded-full border px-3.5 py-2.5 text-[13px] font-medium transition-all duration-200',
                filters.latitude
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

      {/* ── Reset button — only when filters are active ── */}
      {hasActiveFilters(filters) && (
        <button
          onClick={onReset}
          className="text-[13px] font-medium text-text-muted transition-colors hover:text-primary hover:underline"
        >
          Сбросить фильтры
        </button>
      )}
    </div>
  )
}
