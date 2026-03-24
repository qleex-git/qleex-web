'use client'

import { useState } from 'react'
import { MapPin, Search, Check } from 'lucide-react'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Input } from '@/components/ui/input'
import { cityLabel, type City } from '@/stores/city'
import { cn } from '@/lib/utils'

interface CityPickerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  selected: City
  onSelect: (city: City) => void
  cities: City[]
  children: React.ReactNode
}

export function CityPicker({ open, onOpenChange, selected, onSelect, cities, children }: CityPickerProps) {
  const [query, setQuery] = useState('')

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

  function handleSelect(city: City) {
    onSelect(city)
    onOpenChange(false)
    setQuery('')
  }

  function handleOpenChange(v: boolean) {
    onOpenChange(v)
    if (!v) setQuery('')
  }

  const showPopularDivider = !query.trim() && filtered.some((c) => c.isPopular) && filtered.some((c) => !c.isPopular)
  const popularEndIdx = showPopularDivider ? filtered.findIndex((c) => !c.isPopular && c.id !== selected.id) : -1

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        {children}
      </PopoverTrigger>
      <PopoverContent
        align="end"
        side="bottom"
        sideOffset={8}
        className="w-64 max-w-[calc(100vw-2rem)] rounded-2xl p-0 shadow-xl border overflow-hidden"
      >
        <div className="p-2 pb-2.5">
          <div className="relative">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              data-testid="city-search-input"
              placeholder="Поиск города..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-8 h-9 rounded-xl border-transparent bg-transparent text-sm tracking-wide shadow-none focus-visible:border-primary/50 focus-visible:ring-[3px] focus-visible:ring-primary/20 transition-all duration-200"
            />
          </div>
        </div>

        <div className="max-h-72 overflow-y-auto px-1.5 pb-1.5">
          {filtered.length === 0 ? (
            <div data-testid="city-empty-state" className="flex flex-col items-center justify-center py-8 text-muted-foreground">
              <MapPin size={24} className="mb-1.5 opacity-40" />
              <p className="text-xs font-medium">Город не найден</p>
            </div>
          ) : (
            <div className="space-y-0.5">
              {filtered.map((city, idx) => {
                const isSelected = selected.id === city.id
                const showDivider = showPopularDivider && idx === popularEndIdx
                return (
                  <div key={city.id}>
                    {showDivider && (
                      <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider px-2.5 pt-2 pb-1">
                        Все города
                      </p>
                    )}
                    <button
                      data-testid={`city-option-${city.id}`}
                      onClick={() => handleSelect(city)}
                      className={cn(
                        'flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors',
                        isSelected
                          ? 'bg-primary/10 text-primary font-semibold'
                          : 'hover:bg-muted',
                      )}
                    >
                      <MapPin size={14} className={cn(isSelected ? 'text-primary' : 'text-muted-foreground')} />
                      <span className="flex-1 text-sm tracking-wide">{cityLabel(city)}</span>
                      {isSelected && <Check size={14} className="text-primary shrink-0" />}
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
