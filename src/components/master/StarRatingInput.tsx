'use client'

import { Star, X } from 'lucide-react'
import { cn } from '@/lib/utils'

interface StarRatingInputProps {
  value: number | null
  onChange: (rating: number | null) => void
  readOnly?: boolean
}

export function StarRatingInput({ value, onChange, readOnly = false }: StarRatingInputProps) {
  return (
    <div data-testid="star-rating-input" className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          data-testid={`star-${star}`}
          disabled={readOnly}
          className={cn(
            'p-0.5 transition-colors duration-[--duration-micro]',
            readOnly ? 'cursor-default' : 'cursor-pointer hover:scale-110',
          )}
          onClick={() => !readOnly && onChange(star)}
          aria-label={`${star} из 5`}
        >
          <Star
            size={20}
            className={cn(
              value != null && star <= value
                ? 'text-amber-400 fill-amber-400'
                : 'text-muted-foreground/30',
            )}
          />
        </button>
      ))}
      {value != null && !readOnly && (
        <button
          type="button"
          data-testid="star-clear"
          className="p-0.5 ml-1 text-muted-foreground hover:text-foreground transition-colors duration-[--duration-micro]"
          onClick={() => onChange(null)}
          aria-label="Сбросить рейтинг"
        >
          <X size={16} />
        </button>
      )}
    </div>
  )
}
