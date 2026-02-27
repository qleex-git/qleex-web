import { cn } from '@/lib/utils'
import type { MasterSort } from '@/types/api'

const SORT_OPTIONS: { value: MasterSort; label: string }[] = [
  { value: 'DEFAULT', label: 'Лучшие' },
  { value: 'RATING', label: 'По рейтингу' },
  { value: 'POPULAR', label: 'Популярные' },
  { value: 'NEWEST', label: 'Новые' },
]

interface SortChipsProps {
  value: MasterSort
  onChange: (sort: MasterSort) => void
}

export function SortChips({ value, onChange }: SortChipsProps) {
  return (
    <div className="flex gap-2 overflow-x-auto no-scrollbar">
      {SORT_OPTIONS.map((option) => (
        <button
          key={option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            'shrink-0 rounded-full px-3 py-1.5 text-sm font-medium transition-colors',
            value === option.value
              ? 'bg-primary text-primary-foreground'
              : 'bg-muted text-muted-foreground hover:bg-muted/80',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
