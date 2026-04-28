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
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <span
      className={cn('inline-flex gap-0.5', interactive && 'cursor-pointer')}
      role={interactive ? 'radiogroup' : 'img'}
      aria-label={interactive ? 'Оценка' : `Оценка: ${value} из 5`}
      onMouseLeave={() => interactive && setHovered(0)}
    >
      {[1, 2, 3, 4, 5].map((star) => {
        const fill = Math.min(1, Math.max(0, display - (star - 1)))
        return (
          // eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events
          <span
            key={star}
            className={cn('relative shrink-0 flex items-center justify-center min-h-11 min-w-11', !interactive && 'min-h-0 min-w-0')}
            style={interactive ? undefined : { width: px, height: px }}
            onMouseEnter={() => interactive && setHovered(star)}
            onClick={() => interactive && onChange?.(star)}
            {...(interactive ? {
              role: 'radio',
              'aria-checked': star === value,
              'aria-label': `${star} из 5`,
              tabIndex: star === (value || 1) ? 0 : -1,
              onKeyDown: (e: React.KeyboardEvent) => {
                if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
                  e.preventDefault(); onChange?.(Math.min(5, (value || 0) + 1))
                }
                if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
                  e.preventDefault(); onChange?.(Math.max(1, (value || 2) - 1))
                }
                if (e.key === 'Home') { e.preventDefault(); onChange?.(1) }
                if (e.key === 'End') { e.preventDefault(); onChange?.(5) }
                if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); onChange?.(star) }
              },
            } : {})}
          >
            <span className="relative" style={{ width: px, height: px }}>
              {/* Empty star (background) */}
              <Star
                size={px}
                className="absolute inset-0 text-text-muted/30 transition-colors duration-150"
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
                      'text-accent fill-accent transition-colors duration-150',
                      interactive && hovered && 'text-accent/80 fill-accent/80',
                    )}
                    strokeWidth={1.5}
                  />
                </span>
              )}
            </span>
          </span>
        )
      })}
    </span>
  )
}
