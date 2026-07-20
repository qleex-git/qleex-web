import Image from 'next/image'
import { MapPin, Star } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatDistance } from '@/lib/location/format-distance'
import type { MasterProfileSummary } from '@/types/api'
import { isToday, parseISO } from 'date-fns'

/* ── Gradient fallbacks (matching MasterCard) ── */
const GRADIENTS = [
  'var(--gradient-avatar-1)',
  'var(--gradient-avatar-2)',
  'var(--gradient-avatar-3)',
  'var(--gradient-avatar-4)',
  'var(--gradient-avatar-5)',
]

/**
 * Ink per gradient. This is the one place the avatar gradients carry REAL
 * content — a master's initials at 24px — rather than a decorative watermark,
 * so the ink has to be legible on each. White works on the violets and the ink
 * gradient, but on the light gold (-3) it lands at ~1.7:1, which is unreadable;
 * that pairing gets the near-black `--q-on-accent`, the same token used for
 * text on the gold fill elsewhere (8.4:1). Indices track GRADIENTS above.
 */
const GRADIENT_INKS = [
  'text-white/80',
  'text-white/80',
  'text-on-accent',
  'text-white/80',
  'text-white/80',
]

function initials(name: string) {
  return name.split(' ').filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase() || '?'
}

interface MapPopupCardProps {
  master: MasterProfileSummary
  onBook: (id: string) => void
  onNavigate: (id: string) => void
}

export function MapPopupCard({ master, onBook, onNavigate }: MapPopupCardProps) {
  const gradientIdx = master.id.charCodeAt(0) % GRADIENTS.length
  const minPrice = master.services
    .filter((s) => s.active)
    .reduce((min, s) => Math.min(min, s.price), Infinity)
  const hasPrice = isFinite(minPrice)
  const topServices = master.services
    .filter((s) => s.active)
    .slice(0, 2)
    .map((s) => s.title)
  const availableToday = master.nextSlotAt
    ? isToday(parseISO(master.nextSlotAt))
    : false

  return (
    <div className="w-[280px] overflow-hidden rounded-xl bg-card shadow-xl">
      {/* Photo */}
      <button
        type="button"
        onClick={() => onNavigate(master.id)}
        className="relative block h-[140px] w-full overflow-hidden"
      >
        {master.avatarUrl ? (
          // F101: 280×140 popup card thumbnail.
          <Image
            src={master.avatarUrl}
            alt={master.displayName}
            fill
            sizes="280px"
            className="object-cover"
          />
        ) : (
          <div
            className="flex h-full w-full items-center justify-center"
            style={{ background: GRADIENTS[gradientIdx] }}
          >
            <span className={`text-2xl font-bold ${GRADIENT_INKS[gradientIdx]}`}>
              {initials(master.displayName)}
            </span>
          </div>
        )}
      </button>

      {/* Info */}
      <div className="space-y-2 p-3.5">
        {/* Rating */}
        {master.averageRating != null && master.reviewCount > 0 && (
          <div className="flex items-center gap-1 text-xs">
            <Star size={12} className="fill-accent text-accent" />
            <span className="font-semibold text-foreground">{master.averageRating.toFixed(1)}</span>
            <span className="text-muted-foreground">({master.reviewCount})</span>
          </div>
        )}

        {/* Name */}
        <button
          type="button"
          onClick={() => onNavigate(master.id)}
          className="block text-left text-sm font-semibold text-foreground leading-tight hover:text-primary transition-colors"
        >
          {master.displayName}
        </button>

        {/* Services */}
        {topServices.length > 0 && (
          <p className="text-xs text-muted-foreground truncate">
            {topServices.join(', ')}
          </p>
        )}

        {/* Price + Distance + Availability */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          {hasPrice && (
            <span className="font-semibold text-foreground">
              от {minPrice.toLocaleString('ru-RU')}&nbsp;₽
            </span>
          )}
          {formatDistance(master.distanceKm) && (
            <span data-testid="master-distance" className="flex items-center gap-0.5 text-muted-foreground">
              <MapPin size={10} />
              {formatDistance(master.distanceKm)}
            </span>
          )}
          {availableToday && (
            <span className="text-state-success font-medium">Свободна сегодня</span>
          )}
        </div>

        {/* CTA */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onBook(master.id)
          }}
          className={cn(
            'mt-1 w-full rounded-full bg-primary py-2.5 text-sm font-bold text-white',
            'transition-all hover:bg-primary/90 active:scale-[0.98]',
          )}
        >
          Записаться
        </button>
      </div>
    </div>
  )
}
