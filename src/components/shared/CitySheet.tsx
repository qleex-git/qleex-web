'use client'

import { useState } from 'react'
import { MapPin, Search } from 'lucide-react'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Input } from '@/components/ui/input'
import { cityLabel, resolveRecentCities, useCityStore, type City } from '@/stores/city'
import { isGpsCityDetectEnabled } from '@/lib/features'
import { DetectCityButton } from './DetectCityButton'
import { cn } from '@/lib/utils'

interface CityPickerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  selected: City
  onSelect: (city: City) => void
  cities: City[]
  children: React.ReactNode
}

interface CityListBodyProps {
  selected: City
  /** Called with the chosen city. The caller is responsible for closing its container. */
  onSelect: (city: City) => void
  cities: City[]
  /**
   * Scroll cap for the list region. The anchored desktop popover keeps the
   * compact `max-h-72`; the mobile Drawer passes a taller cap so it doesn't
   * waste the available sheet height (the Drawer's own height bounds it).
   */
  listMaxHeightClass?: string
}

/**
 * Search field + city list, container-agnostic. Rendered inside the desktop
 * Popover (`CityPicker`) and the mobile Drawer (`ResponsiveSheet`) alike so the
 * filtering/sorting logic lives in exactly one place.
 */
export function CityListBody({ selected, onSelect, cities, listMaxHeightClass = 'max-h-72' }: CityListBodyProps) {
  const [query, setQuery] = useState('')
  const recentCityIds = useCityStore((s) => s.recentCityIds)

  // Recently picked cities (Ozon/Avito/hh.ru pattern) — shown only without an
  // active search query. Resolve ids → City, keep only ones still in the
  // served list, drop the currently-selected city (it's pinned at the top of
  // the main list), and cap the visible count.
  const recentCities = query.trim()
    ? []
    : resolveRecentCities(recentCityIds)
        .filter((c) => c.id !== selected.id && cities.some((x) => x.id === c.id))
        .slice(0, 4)

  const searched = query.trim()
    ? cities.filter((c) => {
        const q = query.trim().toLowerCase()
        return c.name.toLowerCase().includes(q) || (c.region?.toLowerCase().includes(q) ?? false)
      })
    : cities

  // Without search: popular first, then all alphabetically
  const sorted = query.trim()
    ? searched
    : (() => {
        const popular = searched.filter((c) => c.isPopular)
        const rest = searched.filter((c) => !c.isPopular)
        return [...popular, ...rest]
      })()

  // Pin selected city to top
  const filtered = !sorted.some((c) => c.id === selected.id) || sorted[0]?.id === selected.id
    ? sorted
    : [selected, ...sorted.filter((c) => c.id !== selected.id)]

  const showPopularDivider = !query.trim() && filtered.some((c) => c.isPopular) && filtered.some((c) => !c.isPopular)
  const popularEndIdx = showPopularDivider ? filtered.findIndex((c) => !c.isPopular && c.id !== selected.id) : -1

  return (
    <>
      {/* Search */}
      <div className="p-3 pb-2">
        <div className="relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-placeholder" />
          <Input
            data-testid="city-search-input"
            inputMode="search"
            enterKeyHint="search"
            autoCapitalize="none"
            placeholder="Поиск города..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-10 rounded-xl border-none bg-surface-tinted pl-9 text-sm shadow-none placeholder:text-text-muted/60 focus-visible:bg-border-rest focus-visible:ring-0 transition-all duration-200"
          />
        </div>
      </div>

      {/* Auto-detect (Yandex-Eda-style) — only without an active search query. */}
      {isGpsCityDetectEnabled() && !query.trim() && (
        <div className="px-2 pb-1">
          <DetectCityButton
            onDetected={(city) => {
              onSelect(city)
              setQuery('')
            }}
          />
        </div>
      )}

      {/* Recently picked cities — one-tap re-selection, only without search. */}
      {recentCities.length > 0 && (
        <div className="px-2 pb-1">
          <p className="px-3 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-widest text-text-muted">
            Недавние
          </p>
          <div className="space-y-0.5">
            {recentCities.map((city) => (
              <button
                key={city.id}
                data-testid={`recent-city-${city.id}`}
                onClick={() => {
                  onSelect(city)
                  setQuery('')
                }}
                className="group flex min-h-[var(--tap)] w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-foreground transition-all duration-150 hover:bg-surface-tinted active:scale-[0.98]"
              >
                <MapPin size={15} className="text-text-muted" />
                <span className="flex-1 text-sm font-medium">{cityLabel(city)}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* City list */}
      <div className={cn('overflow-y-auto px-2 pb-2', listMaxHeightClass)}>
        {filtered.length === 0 ? (
          <div data-testid="city-empty-state" className="flex flex-col items-center justify-center py-10 text-text-muted">
            <MapPin size={28} className="mb-2 opacity-30" />
            <p className="text-sm font-medium">Город не найден</p>
          </div>
        ) : (
          <div className="space-y-0.5">
            {filtered.map((city, idx) => {
              const isSelected = selected.id === city.id
              const showDivider = showPopularDivider && idx === popularEndIdx
              return (
                <div key={city.id}>
                  {showDivider && (
                    <p className="px-3 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-widest text-text-muted">
                      Все города
                    </p>
                  )}
                  <button
                    data-testid={`city-option-${city.id}`}
                    onClick={() => {
                      onSelect(city)
                      setQuery('')
                    }}
                    className={cn(
                      'group flex min-h-[var(--tap)] w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-all duration-150',
                      isSelected
                        ? 'bg-primary text-white shadow-sm'
                        : 'text-foreground hover:bg-surface-tinted active:scale-[0.98]',
                    )}
                  >
                    <span className={cn('flex-1 text-sm', isSelected ? 'font-semibold' : 'font-medium')}>
                      {cityLabel(city)}
                    </span>
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </>
  )
}

export function CityPicker({ open, onOpenChange, selected, onSelect, cities, children }: CityPickerProps) {
  function handleSelect(city: City) {
    onSelect(city)
    onOpenChange(false)
  }

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        {children}
      </PopoverTrigger>
      <PopoverContent
        align="end"
        side="bottom"
        sideOffset={8}
        className="w-72 max-w-[calc(100vw-2rem)] rounded-2xl p-0 shadow-2xl border border-border-rest overflow-hidden"
      >
        <CityListBody selected={selected} onSelect={handleSelect} cities={cities} />
      </PopoverContent>
    </Popover>
  )
}
