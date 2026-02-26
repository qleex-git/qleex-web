'use client'

import { useState } from 'react'
import { Star } from 'lucide-react'
import { cn } from '@/lib/utils'

const SIZES = { sm: 14, md: 18, lg: 22 } as const

export function StarRating({
  value,
  onChange,
  size = 'md',
  readonly = false,
}: {
  value: number
  onChange?: (value: number) => void
  size?: 'sm' | 'md' | 'lg'
  readonly?: boolean
}) {
  const [hovered, setHovered] = useState(0)
  const interactive = !readonly && !!onChange
  const display = hovered || value
  const px = SIZES[size]

  return (
    <span
      className={cn('inline-flex gap-0.5', interactive && 'cursor-pointer')}
      onMouseLeave={() => interactive && setHovered(0)}
    >
      {[1, 2, 3, 4, 5].map((star) => {
        const fill = Math.min(1, Math.max(0, display - (star - 1)))
        return (
          <span
            key={star}
            className="relative shrink-0"
            style={{ width: px, height: px }}
            onMouseEnter={() => interactive && setHovered(star)}
            onClick={() => interactive && onChange?.(star)}
          >
            {/* Empty star (background) */}
            <Star
              size={px}
              className="absolute inset-0 text-muted-foreground/30 transition-colors duration-150"
              strokeWidth={1.5}
            />
            {/* Filled star (clipped) */}
            {fill > 0 && (
              <span
                className="absolute inset-0 overflow-hidden"
                style={{ width: `${fill * 100}%` }}
              >
                <Star
                  size={px}
                  className={cn(
                    'text-primary fill-primary transition-colors duration-150',
                    interactive && hovered && 'text-primary/80 fill-primary/80',
                  )}
                  strokeWidth={1.5}
                />
              </span>
            )}
          </span>
        )
      })}
    </span>
  )
}
