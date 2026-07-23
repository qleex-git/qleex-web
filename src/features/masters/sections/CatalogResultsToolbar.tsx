'use client'

import { useMemo } from 'react'
import { ArrowUpDown, ChevronDown, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { MasterSort, ServiceCategory } from '@/types/api'
import type { MasterFilters } from '@/hooks/useMasters'
import { getCategoryLabel } from '@/lib/categories'
import { specializationLabel } from '@/lib/master-specializations'
import { SORT_OPTIONS, GEO_SORT, pluralMasters } from '@/features/masters/constants'

/* ── Types ────────────────────────────────────────────────────────── */

/**
 * Structural subset of the {@link useCatalogFilters} return the toolbar needs.
 * Declared here (not imported) so the toolbar stays decoupled from the hook's
 * full surface and can be unit-tested with a light fake.
 */
interface ToolbarFilterApi {
  readonly urlFilters: {
    sort: MasterSort
    category?: ServiceCategory
    specialization?: string
    priceMin?: number
    priceMax?: number
    minRating?: number
    availableToday?: boolean
    latitude?: number
    radiusKm?: number
    metro?: string
    district?: string
    availableDate?: string
    timesOfDay: string[]
  }
  /** True when any filter chip OR a search query is active (drives «Сбросить»). */
  readonly hasActiveFilters: boolean
  readonly handleFilterChange: (partial: Partial<MasterFilters>) => void
  readonly handleCategoryChange: (cat: ServiceCategory | undefined) => void
  readonly handleDateChange: (date: string | undefined) => void
  readonly handleTimesOfDayChange: (tods: string[]) => void
  readonly handleFilterReset: () => void
  readonly updateUrl: (updates: Record<string, string | undefined>) => void
}

interface CatalogResultsToolbarProps {
  /** Matching-master count (already city/tier-adjusted by the page). */
  readonly count: number
  readonly filters: ToolbarFilterApi
  /** Geo supported → offer the «Рядом» sort + surface the nearby chip. */
  readonly hasGeo: boolean
  /** Clears the active «рядом» geo filter (restores the previous sort). */
  readonly onNearbyClear: () => void
  /**
   * Slot-accurate availability is on → «Сегодня»/«Завтра» drive the `date`
   * param (and «Ближайшие» sort is offered). Off → «Сегодня» toggles the plain
   * `availableToday` flag and «Завтра» is hidden (no backing state for it).
   */
  readonly availabilityEnabled: boolean
  readonly className?: string
}

/* ── Local helpers (mirror CatalogDateFilter; kept private) ────────── */

/** Local YYYY-MM-DD (NOT UTC — avoids an off-by-one near midnight). */
function toYmd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const EARLIEST_SORT: { value: MasterSort; label: string } = { value: 'EARLIEST_AVAILABLE', label: 'Ближайшие' }

const TOD_LABELS: Record<string, string> = { morning: 'Утро', afternoon: 'День', evening: 'Вечер' }

function priceLabel(min?: number, max?: number): string {
  if (min != null && max != null) return `${min}–${max} ₽`
  if (min != null) return `от ${min} ₽`
  return `до ${max} ₽`
}

function dateLabel(ymd: string): string {
  const d = new Date(`${ymd}T00:00:00`)
  if (Number.isNaN(d.getTime())) return ymd
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })
}

/* ── Styles ───────────────────────────────────────────────────────── */

const chipClass =
  'inline-flex shrink-0 items-center gap-1 rounded-full border border-border-interactive bg-card px-3 py-1.5 text-xs font-medium text-text-secondary transition-colors hover:border-border-focus hover:bg-surface-tinted hover:text-foreground'

const toggleBase = 'shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all duration-200'
const toggleOn = 'border-border-focus bg-surface-tinted text-primary'
const toggleOff = 'border-border-interactive bg-card text-text-secondary hover:border-border-focus hover:bg-surface-tinted'

/* ── Component ────────────────────────────────────────────────────── */

/**
 * Pinned catalog results toolbar: results count + a visible sort control +
 * removable active-filter chips + «Сегодня»/«Завтра» quick availability
 * toggles. Sticks under the app header (mobile) and sits above the grid
 * (desktop). Reuses the page's existing filter state/handlers — it surfaces
 * the key controls; the full filter set stays behind the FAB/sheet.
 *
 * NB: the page root must use `overflow-x-clip` (not `overflow-hidden`) or the
 * sticky positioning below is defeated by the clipping scroll container.
 */
export function CatalogResultsToolbar({
  count,
  filters,
  hasGeo,
  onNearbyClear,
  availabilityEnabled,
  className,
}: CatalogResultsToolbarProps) {
  const uf = filters.urlFilters
  const currentSort = uf.sort ?? 'DEFAULT'

  const todayYmd = toYmd(new Date())
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  const tomorrowYmd = toYmd(tomorrow)

  const sortOptions = useMemo(() => {
    const opts = [...SORT_OPTIONS, ...(hasGeo ? [GEO_SORT] : []), ...(uf.availableDate ? [EARLIEST_SORT] : [])]
    // Guarantee the active sort always has a matching <option>, even from a
    // hand-typed / shared URL (e.g. ?sort=DISTANCE without geo, or
    // ?sort=EARLIEST_AVAILABLE without a date) — otherwise the controlled
    // <select> would silently mislabel the real order as «Лучшие».
    if (!opts.some((o) => o.value === currentSort)) {
      const known = [GEO_SORT, EARLIEST_SORT, ...SORT_OPTIONS].find((o) => o.value === currentSort)
      if (known) opts.push(known)
    }
    return opts
  }, [hasGeo, uf.availableDate, currentSort])

  const chips = useMemo(() => {
    const list: { key: string; label: string; onRemove: () => void }[] = []
    if (uf.category) {
      list.push({ key: 'category', label: getCategoryLabel(uf.category), onRemove: () => filters.handleCategoryChange(undefined) })
    }
    if (uf.specialization) {
      list.push({ key: 'specialization', label: specializationLabel(uf.specialization), onRemove: () => filters.handleFilterChange({ specialization: undefined }) })
    }
    if (uf.priceMin != null || uf.priceMax != null) {
      list.push({ key: 'price', label: priceLabel(uf.priceMin, uf.priceMax), onRemove: () => filters.handleFilterChange({ priceMin: undefined, priceMax: undefined }) })
    }
    if (uf.minRating != null) {
      list.push({ key: 'rating', label: `★ ${uf.minRating}+`, onRemove: () => filters.handleFilterChange({ minRating: undefined }) })
    }
    if (uf.latitude != null) {
      list.push({ key: 'nearby', label: uf.radiusKm ? `Рядом · ${uf.radiusKm} км` : 'Рядом', onRemove: onNearbyClear })
    }
    if (uf.metro) {
      list.push({ key: 'metro', label: uf.metro, onRemove: () => filters.updateUrl({ metro: undefined }) })
    }
    if (uf.district) {
      list.push({ key: 'district', label: uf.district, onRemove: () => filters.updateUrl({ district: undefined }) })
    }
    // today/tomorrow are represented by the quick toggles — only a *custom*
    // date earns a chip (otherwise it'd double-render with the toggle).
    if (uf.availableDate && uf.availableDate !== todayYmd && uf.availableDate !== tomorrowYmd) {
      list.push({ key: 'date', label: dateLabel(uf.availableDate), onRemove: () => filters.handleDateChange(undefined) })
    }
    if (uf.timesOfDay.length > 0) {
      list.push({ key: 'tod', label: uf.timesOfDay.map((t) => TOD_LABELS[t] ?? t).join(', '), onRemove: () => filters.handleTimesOfDayChange([]) })
    }
    return list
  }, [uf, filters, onNearbyClear, todayYmd, tomorrowYmd])

  const todayActive = availabilityEnabled ? uf.availableDate === todayYmd : !!uf.availableToday
  const tomorrowActive = uf.availableDate === tomorrowYmd

  function onTodayToggle() {
    if (availabilityEnabled) {
      filters.handleDateChange(todayActive ? undefined : todayYmd)
    } else {
      filters.handleFilterChange({ availableToday: uf.availableToday ? undefined : true })
    }
  }

  function onTomorrowToggle() {
    filters.handleDateChange(tomorrowActive ? undefined : tomorrowYmd)
  }

  return (
    <section
      aria-label="Результаты и фильтры"
      className={cn(
        // Sticky under the app header; bleed to the container edges so results
        // scroll cleanly *under* the bar. Needs the page root on `overflow-x-clip`.
        'sticky top-[var(--topbar-h,3.5rem)] z-30 -mx-5 border-b border-border-rest bg-card/95 px-5 py-3 backdrop-blur-md sm:-mx-8 sm:px-8 lg:-mx-12 lg:px-12',
        className,
      )}
    >
      {/* Row 1 — count + sort */}
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-text-secondary" aria-live="polite">
          <span className="font-semibold text-foreground">{count}</span> {pluralMasters(count)}
        </p>

        <div className="relative inline-flex shrink-0 items-center">
          <ArrowUpDown size={13} aria-hidden className="pointer-events-none absolute left-3 text-text-muted" />
          {/*
            Deliberately native. This is the public catalog's primary sort
            control, and it lives inside the `sticky ... backdrop-blur` bar
            above: a Radix Select would have to portal a listbox out of that
            blurred, stacked container and re-run collision detection every
            time the bar re-pins during scroll. Native gives the OS wheel
            picker on touch (where most catalog traffic is), renders before
            hydration, and — the load-bearing bit — is a single controlled node
            whose `value` is driven straight from `currentSort`, so the
            `sortOptions` ↔ URL reconciliation right above (which synthesises a
            matching <option> for a hand-typed ?sort=…) has exactly one place
            to land. The option list is plain label/value pairs, so the
            primitive would add nothing but the portal. Height/font floors:
            min-h-11 plus the 16px coarse-pointer rule in globals.css.
          */}
          <select
            aria-label="Сортировка"
            value={currentSort}
            onChange={(e) => filters.handleFilterChange({ sort: e.target.value as MasterSort })}
            className="min-h-11 appearance-none rounded-full border border-border-interactive bg-card py-2 pl-8 pr-8 text-sm font-medium text-foreground outline-none transition-colors hover:border-border-focus focus:border-border-focus"
          >
            {sortOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <ChevronDown size={14} aria-hidden className="pointer-events-none absolute right-2.5 text-text-muted" />
        </div>
      </div>

      {/* Row 2 — quick availability toggles + active-filter chips + reset */}
      <div className="mt-2.5 flex items-center gap-2 overflow-x-auto pb-0.5">
        <button
          type="button"
          aria-pressed={todayActive}
          onClick={onTodayToggle}
          className={cn(toggleBase, todayActive ? toggleOn : toggleOff)}
        >
          Сегодня
        </button>
        {availabilityEnabled && (
          <button
            type="button"
            aria-pressed={tomorrowActive}
            onClick={onTomorrowToggle}
            className={cn(toggleBase, tomorrowActive ? toggleOn : toggleOff)}
          >
            Завтра
          </button>
        )}

        {chips.length > 0 && <span aria-hidden className="h-5 w-px shrink-0 bg-border-rest" />}

        {chips.map((chip) => (
          <button
            key={chip.key}
            type="button"
            aria-label={`Убрать фильтр: ${chip.label}`}
            onClick={chip.onRemove}
            className={chipClass}
          >
            {chip.label}
            <X size={12} aria-hidden />
          </button>
        ))}

        {filters.hasActiveFilters && (
          <button
            type="button"
            onClick={filters.handleFilterReset}
            className="shrink-0 rounded-full px-3 py-1.5 text-xs font-medium text-text-muted transition-colors hover:text-primary hover:underline"
          >
            Сбросить
          </button>
        )}
      </div>
    </section>
  )
}
