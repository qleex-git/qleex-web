import { useMemo } from 'react'
import { cn } from '@/lib/utils'
import type { MasterSort } from '@/types/api'

const BASE_SORT_OPTIONS: { value: MasterSort; label: string }[] = [
  { value: 'DEFAULT', label: 'Лучшие' },
  { value: 'RATING', label: 'По рейтингу' },
  { value: 'POPULAR', label: 'Популярные' },
  { value: 'NEWEST', label: 'Новые' },
]

const DISTANCE_OPTION: { value: MasterSort; label: string } = { value: 'DISTANCE', label: 'По расстоянию' }

interface SortChipsProps {
  value: MasterSort
  onChange: (sort: MasterSort) => void
  hasGeoOrigin?: boolean
}

export function SortChips({ value, onChange, hasGeoOrigin }: SortChipsProps) {
  const options = useMemo(
    () => hasGeoOrigin ? [DISTANCE_OPTION, ...BASE_SORT_OPTIONS] : BASE_SORT_OPTIONS,
    [hasGeoOrigin],
  )

  return (
    <div className="flex gap-2 overflow-x-auto scrollbar-none" role="radiogroup" aria-label="Сортировка">
      {options.map((option) => (
        <button
          key={option.value}
          role="radio"
          aria-checked={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            'shrink-0 rounded-full h-11 px-4 py-2 text-sm font-medium transition-colors border',
            value === option.value
              ? 'bg-foreground text-background border-foreground'
              : 'bg-card text-deep border-interactive hover:border-focus hover:bg-surface-tinted',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
