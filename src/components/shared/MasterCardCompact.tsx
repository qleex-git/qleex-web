'use client'

import Link from 'next/link'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Star, Crown } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { MasterProfileSummary } from '@/types/api'

function initials(name: string) {
  return name
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

function getMinPrice(master: MasterProfileSummary): number | null {
  const prices = master.services
    .filter((s) => s.active && s.price > 0)
    .map((s) => s.price)
  return prices.length > 0 ? Math.min(...prices) : null
}

function getPrimaryCategory(master: MasterProfileSummary): string | null {
  const active = master.services.find((s) => s.active)
  if (!active) return null
  const LABELS: Record<string, string> = {
    HAIR: 'Волосы',
    NAILS: 'Ногти',
    MAKEUP: 'Макияж',
    BROWS_LASHES: 'Брови',
    MASSAGE: 'Массаж',
    SKINCARE: 'Уход',
    HAIR_REMOVAL: 'Депиляция',
    OTHER: 'Другое',
  }
  return (active.category && LABELS[active.category as keyof typeof LABELS]) ?? null
}

interface MasterCardCompactProps {
  master: MasterProfileSummary
  /** Visual variant for different homepage sections */
  variant?: 'featured' | 'rated'
  className?: string
}

export function MasterCardCompact({
  master,
  variant = 'featured',
  className,
}: MasterCardCompactProps) {
  const minPrice = getMinPrice(master)
  const category = getPrimaryCategory(master)
  const hasRating = master.averageRating != null && master.reviewCount > 0

  return (
    <Link
      href={`/masters/${master.id}`}
      className={cn(
        'group relative flex w-[168px] shrink-0 flex-col overflow-hidden rounded-2xl border border-border bg-card transition-all duration-[--duration-micro]',
        'hover:shadow-lg hover:-translate-y-1',
        'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
        className,
      )}
    >
      {/* Avatar area */}
      <div
        className={cn(
          'relative flex items-center justify-center pt-5 pb-3',
          variant === 'featured'
            ? 'bg-gradient-to-b from-primary/8 to-transparent'
            : 'bg-gradient-to-b from-accent/8 to-transparent',
        )}
      >
        {master.premium && (
          <div className="absolute top-2 right-2">
            <Crown size={14} className="text-accent fill-accent/30" />
          </div>
        )}
        <Avatar className="h-16 w-16 ring-2 ring-background shadow-md">
          <AvatarImage src={master.avatarUrl} alt={master.displayName} />
          <AvatarFallback className="bg-primary/10 text-primary font-bold text-lg">
            {initials(master.displayName)}
          </AvatarFallback>
        </Avatar>
      </div>

      {/* Content area */}
      <div className="flex flex-1 flex-col px-3 pb-3 pt-1">
        {/* Name */}
        <p className="font-semibold text-sm leading-tight truncate">
          {master.displayName}
        </p>

        {/* Category */}
        {category && (
          <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
            {category}
          </p>
        )}

        {/* Rating */}
        {hasRating && (
          <div className="flex items-center gap-1 mt-1.5">
            <Star
              size={12}
              className="text-accent fill-accent shrink-0"
            />
            <span className="text-xs font-semibold tabular-nums">
              {master.averageRating!.toFixed(1)}
            </span>
            <span className="text-[10px] text-muted-foreground">
              ({master.reviewCount})
            </span>
          </div>
        )}

        {/* Price */}
        {minPrice != null && (
          <div className="mt-auto pt-2">
            <span className="inline-flex items-center rounded-lg bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
              от {minPrice} ₽
            </span>
          </div>
        )}
      </div>
    </Link>
  )
}
