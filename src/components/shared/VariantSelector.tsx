'use client'

import type { ServiceVariant } from '@/types/api'
import { cn } from '@/lib/utils'
import { Clock, BadgeRussianRuble } from 'lucide-react'

interface VariantSelectorProps {
  variants: ServiceVariant[]
  selected: ServiceVariant | null
  onSelect: (v: ServiceVariant) => void
}

export function VariantSelector({ variants, selected, onSelect }: VariantSelectorProps) {
  if (variants.length === 0) return null
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">Выберите вариант</p>
      <div className="space-y-1.5">
        {variants.map(v => (
          <button
            key={v.id}
            onClick={() => onSelect(v)}
            className={cn(
              'w-full rounded-xl border p-3 text-left transition-colors duration-[--duration-micro]',
              selected?.id === v.id ? 'border-primary bg-primary/5' : 'hover:bg-muted'
            )}
          >
            <p className="font-medium text-sm">{v.name}</p>
            <div className="flex items-center gap-3 mt-1">
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <Clock size={11} /> {v.durationMinutes} мин
              </span>
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <BadgeRussianRuble size={11} /> {v.price} ₽
              </span>
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}
