import Image from 'next/image'
import { MapPin, Star } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { MasterProfileSummary } from '@/types/api'
import { isToday, parseISO } from 'date-fns'

/* ── Gradient fallbacks (matching MasterCard) ── */
const GRADIENTS = [
  'linear-gradient(135deg, var(--raw-violet) 0%, #A78BFA 100%)',
  'linear-gradient(135deg, var(--raw-dark) 0%, var(--raw-text-deep) 100%)',
  'linear-gradient(135deg, var(--raw-gold) 0%, #F0D78C 100%)',
  'linear-gradient(135deg, #9333EA 0%, #C084FC 100%)',
  'linear-gradient(135deg, #6D28D9 0%, #A78BFA 100%)',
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
    <div className="w-[280px] overflow-hidden rounded-xl bg-white shadow-xl">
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
            <span className="text-2xl font-bold text-white/80">
              {initials(master.displayName)}
            </span>
          </div>
        )}
      </button>

      {/* Info */}
      <div className="space-y-2 p-3.5">
        {/* Rating */}
        {master.averageRating != null && master.reviewCount > 0 && (
          <div className="flex items-center gap-1 text-[12px]">
            <Star size={12} className="fill-amber-400 text-amber-400" />
            <span className="font-semibold text-foreground">{master.averageRating.toFixed(1)}</span>
            <span className="text-muted-foreground">({master.reviewCount})</span>
          </div>
        )}

        {/* Name */}
        <button
          type="button"
          onClick={() => onNavigate(master.id)}
          className="block text-left text-[14px] font-semibold text-foreground leading-tight hover:text-primary transition-colors"
        >
          {master.displayName}
        </button>

        {/* Services */}
        {topServices.length > 0 && (
          <p className="text-[12px] text-muted-foreground truncate">
            {topServices.join(', ')}
          </p>
        )}

        {/* Price + Distance + Availability */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px]">
          {hasPrice && (
            <span className="font-semibold text-foreground">
              от {minPrice.toLocaleString('ru-RU')}&nbsp;₽
            </span>
          )}
          {master.distanceKm != null && (
            <span className="flex items-center gap-0.5 text-muted-foreground">
              <MapPin size={10} />
              {master.distanceKm < 1
                ? `${Math.round(master.distanceKm * 1000)} м`
                : `${master.distanceKm.toFixed(1)} км`}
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
            'mt-1 w-full rounded-full bg-primary py-2.5 text-[13px] font-bold text-white',
            'transition-all hover:bg-primary/90 active:scale-[0.98]',
          )}
        >
          Записаться
        </button>
      </div>
    </div>
  )
}
