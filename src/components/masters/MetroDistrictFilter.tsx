'use client'

import { useMemo, useRef, useState } from 'react'
import { MapPin, Search, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import { useLandmarkOptions } from '@/hooks/useLandmarkOptions'
import type { LandmarkType } from '@/hooks/useLandmarkOptions'
import { trackMetroDistrictFilter } from '@/lib/location/analytics'

/**
 * Metro / district catalog filter (Yandex-Eda / 2GIS feel): a compact trigger
 * that opens a sheet with a Метро | Район toggle, a search box and a scrollable
 * option list. Metro and district are mutually exclusive — picking one clears
 * the other. PRESENTATIONAL: the catalog page owns the URL / filter state; this
 * component only reflects the active value and reports the user's pick.
 *
 * Landmark data is Moscow-only today. When BOTH option lists are empty (any
 * non-Moscow city) the component renders nothing, so there is no dead control.
 */

interface MetroDistrictFilterProps {
  readonly metro: string | null
  readonly district: string | null
  readonly onChange: (next: { metro: string | null; district: string | null }) => void
  readonly className?: string
}

export function MetroDistrictFilter({ metro, district, onChange, className }: MetroDistrictFilterProps) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  // The toggle opens on the tab matching the current selection (district if one
  // is set, else metro) so re-opening lands where the user last was.
  const [activeType, setActiveType] = useState<LandmarkType>(district ? 'DISTRICT' : 'METRO')
  const triggerRef = useRef<HTMLButtonElement>(null)

  const metroQuery = useLandmarkOptions('METRO')
  const districtQuery = useLandmarkOptions('DISTRICT')

  const metroOptions = metroQuery.data ?? []
  const districtOptions = districtQuery.data ?? []
  const options = activeType === 'METRO' ? metroOptions : districtOptions

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return options
    return options.filter((o) => o.name.toLowerCase().includes(q))
  }, [options, search])

  const hasSelection = !!metro || !!district

  // Only render once we KNOW there is landmark data (Moscow). Both empty → no
  // control — UNLESS a metro/district is still applied (e.g. a stale filter that
  // survived a city switch): then we MUST keep the control so the user can see
  // and clear it, rather than leaving an invisible-but-active filter.
  if (metroOptions.length === 0 && districtOptions.length === 0 && !hasSelection) return null

  const triggerLabel = metro ? `м. ${metro}` : district ? `р-н ${district}` : 'Метро и район'

  function openSheet() {
    setActiveType(district ? 'DISTRICT' : 'METRO')
    setSearch('')
    setOpen(true)
  }

  function selectOption(name: string) {
    if (activeType === 'METRO') {
      trackMetroDistrictFilter({ outcome: 'metro', name })
      onChange({ metro: name, district: null })
    } else {
      trackMetroDistrictFilter({ outcome: 'district', name })
      onChange({ district: name, metro: null })
    }
    setOpen(false)
  }

  function reset() {
    trackMetroDistrictFilter({ outcome: 'reset' })
    onChange({ metro: null, district: null })
    setOpen(false)
  }

  function switchType(type: LandmarkType) {
    setActiveType(type)
    setSearch('')
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        data-testid="metro-district-filter"
        onClick={openSheet}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={cn(
          'inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-xs font-medium transition-colors',
          hasSelection
            ? 'bg-primary text-white'
            : 'border border-border-rest bg-card text-text-secondary hover:bg-surface-tinted',
          className,
        )}
      >
        <MapPin size={12} className="shrink-0" />
        {triggerLabel}
        {hasSelection && (
          <span
            role="button"
            tabIndex={0}
            aria-label="Сбросить"
            onClick={(e) => {
              e.stopPropagation()
              reset()
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                e.stopPropagation()
                reset()
              }
            }}
            className="ml-0.5 inline-flex items-center justify-center rounded-full transition-opacity hover:opacity-80"
          >
            <X size={13} className="shrink-0" />
          </span>
        )}
      </button>

      <ResponsiveSheet
        open={open}
        onOpenChange={setOpen}
        title="Метро и район"
        description="Найдите мастеров рядом с нужной точкой"
        context="metro_district_filter"
        triggerRef={triggerRef}
      >
        {/* Segmented Метро | Район toggle */}
        <div
          role="tablist"
          aria-label="Тип ориентира"
          className="mb-4 flex gap-1 rounded-full bg-surface-tinted p-1"
        >
          {(['METRO', 'DISTRICT'] as const).map((type) => {
            const active = activeType === type
            return (
              <button
                key={type}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`metro-district-tab-${type}`}
                onClick={() => switchType(type)}
                className={cn(
                  'min-h-9 flex-1 rounded-full px-4 text-sm font-medium transition-colors',
                  active ? 'bg-card text-text-deep shadow-sm' : 'text-text-muted hover:text-text-secondary',
                )}
              >
                {type === 'METRO' ? 'Метро' : 'Район'}
              </button>
            )
          })}
        </div>

        {/* Search */}
        <div className="relative mb-3">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
          <input
            type="text"
            inputMode="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={activeType === 'METRO' ? 'Поиск станции' : 'Поиск района'}
            aria-label={activeType === 'METRO' ? 'Поиск станции метро' : 'Поиск района'}
            className="min-h-11 w-full rounded-xl border border-border-rest bg-card py-2 pl-9 pr-3 text-sm text-text-deep placeholder:text-text-muted focus:border-border-focus focus:outline-none"
          />
        </div>

        {/* Reset */}
        {hasSelection && (
          <button
            type="button"
            data-testid="metro-district-reset"
            onClick={reset}
            className="mb-2 text-xs font-medium text-text-muted transition-colors hover:text-primary hover:underline"
          >
            Сбросить
          </button>
        )}

        {/* Option list */}
        <div role="listbox" aria-label={activeType === 'METRO' ? 'Станции метро' : 'Районы'} className="flex flex-col">
          {filtered.length === 0 ? (
            <p className="py-6 text-center text-sm text-text-muted">Ничего не найдено</p>
          ) : (
            filtered.map((opt) => {
              const selected = activeType === 'METRO' ? opt.name === metro : opt.name === district
              return (
                <button
                  key={opt.name}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  data-testid={`metro-district-option-${opt.name}`}
                  onClick={() => selectOption(opt.name)}
                  className={cn(
                    'flex min-h-11 items-center gap-2 rounded-lg px-3 text-left text-sm transition-colors',
                    selected ? 'bg-surface-tinted font-medium text-primary' : 'text-text-deep hover:bg-surface-tinted',
                  )}
                >
                  <MapPin size={14} className="shrink-0 text-text-muted" />
                  {opt.name}
                </button>
              )
            })
          )}
        </div>
      </ResponsiveSheet>
    </>
  )
}
