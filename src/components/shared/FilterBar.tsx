'use client'

import { useState, useRef } from 'react'
import { MapPin, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import {
  PRICE_PRESETS,
  RATING_OPTIONS,
  formatPriceRange,
} from '@/lib/filters'
import { CATEGORY_OPTIONS, getCategoryLabel } from '@/lib/categories'
import type { MasterFilters, ListingType } from '@/hooks/useMasters'
import type { ServiceCategory } from '@/types/api'

interface FilterBarProps {
  filters: MasterFilters
  onChange: (filters: MasterFilters) => void
  nearbyActive?: boolean
  onNearbyToggle?: () => void
}

export function FilterBar({ filters, onChange, nearbyActive, onNearbyToggle }: FilterBarProps) {
  const [openSheet, setOpenSheet] = useState<'category' | 'price' | 'rating' | 'type' | null>(null)
  const typeRef = useRef<HTMLButtonElement>(null)
  const categoryRef = useRef<HTMLButtonElement>(null)
  const priceRef = useRef<HTMLButtonElement>(null)
  const ratingRef = useRef<HTMLButtonElement>(null)

  const hasCategory = !!filters.category
  const hasPrice = filters.priceMin != null || filters.priceMax != null
  const hasRating = filters.minRating != null
  const hasAvailableToday = !!filters.availableToday

  function update(partial: Partial<MasterFilters>) {
    onChange({ ...filters, ...partial })
  }

  return (
    <>
      <div className="flex gap-2 overflow-x-auto scrollbar-none" data-testid="filter-bar">
        {/* Listing Type */}
        <FilterPill
          ref={typeRef}
          active={!!filters.listingType && filters.listingType !== 'all'}
          label={filters.listingType === 'salon' ? 'Салоны' : filters.listingType === 'master' ? 'Мастера' : 'Мастера и салоны'}
          onClick={() => setOpenSheet('type')}
          onClear={filters.listingType && filters.listingType !== 'all' ? () => update({ listingType: 'all' }) : undefined}
        />

        {/* Category */}
        <FilterPill
          ref={categoryRef}
          active={hasCategory}
          label={hasCategory ? getCategoryLabel(filters.category!) : 'Категория'}
          onClick={() => setOpenSheet('category')}
          onClear={hasCategory ? () => update({ category: undefined }) : undefined}
        />

        {/* Price */}
        <FilterPill
          ref={priceRef}
          active={hasPrice}
          label={hasPrice ? formatPriceRange(filters.priceMin, filters.priceMax) : 'Цена'}
          onClick={() => setOpenSheet('price')}
          onClear={hasPrice ? () => update({ priceMin: undefined, priceMax: undefined }) : undefined}
        />

        {/* Rating */}
        <FilterPill
          ref={ratingRef}
          active={hasRating}
          label={hasRating ? `${filters.minRating}+` : 'Рейтинг'}
          onClick={() => setOpenSheet('rating')}
          onClear={hasRating ? () => update({ minRating: undefined }) : undefined}
        />

        {/* Available Today */}
        <FilterPill
          active={hasAvailableToday}
          label="Работает сегодня"
          onClick={() => update({ availableToday: !filters.availableToday })}
          onClear={hasAvailableToday ? () => update({ availableToday: undefined }) : undefined}
        />

        {/* Nearby */}
        {onNearbyToggle && (
          <FilterPill
            active={!!nearbyActive}
            label="Рядом"
            icon={<MapPin size={14} />}
            onClick={onNearbyToggle}
            onClear={nearbyActive ? onNearbyToggle : undefined}
          />
        )}
      </div>

      {/* Category Sheet */}
      <ResponsiveSheet
        open={openSheet === 'category'}
        onOpenChange={(open) => !open && setOpenSheet(null)}
        title="Категория"
        context="filter-category"
        triggerRef={categoryRef}
      >
        <CategoryPicker
          value={filters.category}
          onSelect={(cat) => {
            update({ category: cat })
            setOpenSheet(null)
          }}
        />
      </ResponsiveSheet>

      {/* Price Sheet */}
      <ResponsiveSheet
        open={openSheet === 'price'}
        onOpenChange={(open) => !open && setOpenSheet(null)}
        title="Цена"
        context="filter-price"
        triggerRef={priceRef}
      >
        <PricePicker
          min={filters.priceMin}
          max={filters.priceMax}
          onSelect={(min, max) => {
            update({ priceMin: min, priceMax: max })
            setOpenSheet(null)
          }}
        />
      </ResponsiveSheet>

      {/* Rating Sheet */}
      <ResponsiveSheet
        open={openSheet === 'rating'}
        onOpenChange={(open) => !open && setOpenSheet(null)}
        title="Рейтинг"
        context="filter-rating"
        triggerRef={ratingRef}
      >
        <RatingPicker
          value={filters.minRating}
          onSelect={(val) => {
            update({ minRating: val })
            setOpenSheet(null)
          }}
        />
      </ResponsiveSheet>

      {/* Type Sheet */}
      <ResponsiveSheet
        open={openSheet === 'type'}
        onOpenChange={(open) => !open && setOpenSheet(null)}
        title="Тип"
        context="filter-type"
        triggerRef={typeRef}
      >
        <TypePicker
          value={filters.listingType ?? 'all'}
          onSelect={(val) => {
            update({ listingType: val })
            setOpenSheet(null)
          }}
        />
      </ResponsiveSheet>
    </>
  )
}

// ── Type picker ──────────────────────────────────────────────────────────

function TypePicker({ value, onSelect }: { value: ListingType; onSelect: (v: ListingType) => void }) {
  const masterOn = value === 'all' || value === 'master'
  const salonOn = value === 'all' || value === 'salon'

  function toggle(type: 'master' | 'salon') {
    if (type === 'master') {
      if (masterOn && salonOn) onSelect('salon')
      else if (masterOn && !salonOn) return // can't uncheck both
      else onSelect(salonOn ? 'all' : 'master')
    } else {
      if (salonOn && masterOn) onSelect('master')
      else if (salonOn && !masterOn) return
      else onSelect(masterOn ? 'all' : 'salon')
    }
  }

  return (
    <div className="space-y-2 px-1">
      {([
        { key: 'master' as const, label: 'Мастера', description: 'Частные мастера', checked: masterOn },
        { key: 'salon' as const, label: 'Салоны', description: 'Мастера в салонах', checked: salonOn },
      ]).map(opt => (
        <button
          key={opt.key}
          onClick={() => toggle(opt.key)}
          className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left transition-colors hover:bg-surface-tinted"
        >
          <div className={cn(
            'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition-colors',
            opt.checked ? 'border-primary bg-primary' : 'border-border-interactive',
          )}>
            {opt.checked && (
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                <path d="M2.5 6L5 8.5L9.5 3.5" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">{opt.label}</p>
            <p className="text-xs text-text-muted">{opt.description}</p>
          </div>
        </button>
      ))}
    </div>
  )
}

// ── Pill button ────────────────────────────────────────────────────────────

import { forwardRef } from 'react'

interface FilterPillProps {
  active: boolean
  label: string
  onClick: () => void
  onClear?: () => void
  icon?: React.ReactNode
}

const FilterPill = forwardRef<HTMLButtonElement, FilterPillProps>(
  function FilterPill({ active, label, onClick, onClear, icon }, ref) {
    return (
      <button
        ref={ref}
        type="button"
        data-testid="filter-pill"
        onClick={onClick}
        className={cn(
          'shrink-0 rounded-full h-9 px-3 text-sm font-medium transition-colors inline-flex items-center gap-1.5 border',
          active
            ? 'bg-surface-tinted border-focus text-primary'
            : 'bg-card text-deep border-interactive hover:border-focus hover:bg-surface-tinted',
        )}
      >
        {icon}
        {label}
        {active && onClear && (
          // eslint-disable-next-line jsx-a11y/click-events-have-key-events
          <span
            role="button"
            aria-label={`Убрать фильтр ${label}`}
            data-testid="filter-clear"
            tabIndex={0}
            onClick={(e) => { e.stopPropagation(); onClear() }}
            className="ml-0.5 rounded-full p-0.5 hover:bg-primary/10"
          >
            <X size={14} />
          </span>
        )}
      </button>
    )
  },
)

// ── Category Picker ────────────────────────────────────────────────────────

function CategoryPicker({ value, onSelect }: { value?: ServiceCategory; onSelect: (v?: ServiceCategory) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2 p-2" data-testid="category-picker">
      <button
        type="button"
        onClick={() => onSelect(undefined)}
        className={cn(
          'rounded-xl px-3 py-2.5 text-sm font-medium transition-colors text-left',
          !value ? 'bg-foreground text-background' : 'bg-surface-tinted text-deep hover:bg-[var(--color-border-interactive)]',
        )}
      >
        Все
      </button>
      {CATEGORY_OPTIONS.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onSelect(opt.value)}
          className={cn(
            'rounded-xl px-3 py-2.5 text-sm font-medium transition-colors text-left',
            value === opt.value
              ? 'bg-foreground text-background'
              : 'bg-surface-tinted text-deep hover:bg-[var(--color-border-interactive)]',
          )}
        >
          {opt.label}
        </button>
      ))}
    </div>
  )
}

// ── Price Picker ───────────────────────────────────────────────────────────

import { Input } from '@/components/ui/input'
import { FormError } from '@/components/ui/form-error'

function PricePicker({
  min, max, onSelect,
}: {
  min?: number; max?: number
  onSelect: (min?: number, max?: number) => void
}) {
  const [customMin, setCustomMin] = useState(min?.toString() ?? '')
  const [customMax, setCustomMax] = useState(max?.toString() ?? '')
  const [error, setError] = useState('')

  function selectPreset(preset: { min?: number; max?: number }) {
    onSelect(preset.min, preset.max)
  }

  function applyCustom() {
    const parsedMin = customMin ? parseInt(customMin, 10) : undefined
    const parsedMax = customMax ? parseInt(customMax, 10) : undefined

    if (parsedMin != null && parsedMin < 0) { setError('Минимум >= 0'); return }
    if (parsedMax != null && parsedMax < 0) { setError('Максимум >= 0'); return }
    if (parsedMin != null && parsedMax != null && parsedMin > parsedMax) {
      setError('Минимум не больше максимума')
      return
    }
    setError('')
    onSelect(parsedMin, parsedMax)
  }

  function isActivePreset(preset: { min?: number; max?: number }) {
    return preset.min === min && preset.max === max
  }

  return (
    <div className="space-y-3 p-2" data-testid="price-picker">
      {/* Clear */}
      <button
        type="button"
        onClick={() => onSelect(undefined, undefined)}
        className={cn(
          'w-full rounded-xl px-3 py-2.5 text-sm font-medium transition-colors text-left',
          min == null && max == null
            ? 'bg-foreground text-background'
            : 'bg-surface-tinted text-deep hover:bg-[var(--color-border-interactive)]',
        )}
      >
        Любая цена
      </button>

      {/* Presets */}
      <div className="grid grid-cols-2 gap-2">
        {PRICE_PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => selectPreset(preset)}
            className={cn(
              'rounded-xl px-3 py-2.5 text-sm font-medium transition-colors text-left',
              isActivePreset(preset)
                ? 'bg-foreground text-background'
                : 'bg-surface-tinted text-deep hover:bg-[var(--color-border-interactive)]',
            )}
          >
            {preset.label}
          </button>
        ))}
      </div>

      {/* Custom range */}
      <div className="flex gap-2 items-center">
        <Input
          data-testid="price-min-input"
          type="number" inputMode="numeric"
          placeholder="От"
          value={customMin}
          onChange={(e) => { setCustomMin(e.target.value); setError('') }}
          className="flex-1"
          min={0}
          error={!!error}
          errorId="filterbar-price-error"
        />
        <span className="text-text-muted">—</span>
        <Input
          data-testid="price-max-input"
          type="number" inputMode="numeric"
          placeholder="До"
          value={customMax}
          onChange={(e) => { setCustomMax(e.target.value); setError('') }}
          className="flex-1"
          min={0}
          error={!!error}
          errorId="filterbar-price-error"
        />
        <button
          type="button"
          onClick={applyCustom}
          className="shrink-0 rounded-full bg-foreground text-background px-3 py-2 text-sm font-medium"
        >
          OK
        </button>
      </div>
      {/* Set on «OK», cleared on the next keystroke — announce it. */}
      <FormError id="filterbar-price-error" className="text-sm" data-testid="price-error">
        {error}
      </FormError>
    </div>
  )
}

// ── Rating Picker ──────────────────────────────────────────────────────────

function RatingPicker({ value, onSelect }: { value?: number; onSelect: (v?: number) => void }) {
  return (
    <div className="space-y-1 p-2" data-testid="rating-picker">
      {RATING_OPTIONS.map((opt) => (
        <button
          key={opt.label}
          type="button"
          onClick={() => onSelect(opt.value)}
          className={cn(
            'w-full rounded-xl px-3 py-2.5 text-sm font-medium transition-colors text-left',
            value === opt.value
              ? 'bg-foreground text-background'
              : 'bg-surface-tinted text-deep hover:bg-[var(--color-border-interactive)]',
          )}
        >
          {opt.label}
        </button>
      ))}
    </div>
  )
}
