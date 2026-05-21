'use client'

// F101: migrated to `next/image` (prod hosts in next.config.ts remotePatterns).

import { useEffect } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useMotion } from '@/components/shared/MotionProvider'
import { useSeenIds } from '@/hooks/useSeenIds'
import { useToday } from '@/hooks/useToday'
import { cardEnter, pressable } from '@/lib/motion'
import { cn } from '@/lib/utils'
import { track } from '@/lib/analytics'
import { Clock, MapPin } from 'lucide-react'
import { FavoriteButton } from '@/components/shared/FavoriteButton'
import { formatNextSlot, initials } from '@/lib/format'
import type { FavoriteMasterCard as FavoriteMasterCardType } from '@/types/api'

/* ── Gradient fallbacks for masters without photos ── */
const GRADIENTS = [
  'linear-gradient(135deg, var(--raw-violet) 0%, #A78BFA 100%)',
  'linear-gradient(135deg, var(--raw-dark) 0%, var(--raw-text-deep) 100%)',
  'linear-gradient(135deg, var(--raw-gold) 0%, #F0D78C 100%)',
  'linear-gradient(135deg, #9333EA 0%, #C084FC 100%)',
  'linear-gradient(135deg, #6D28D9 0%, #A78BFA 100%)',
]

// F5 — `now` is a parameter (not `new Date()` in the function body) so the
// helpers stay SSR-safe. Callers pass a stable `useToday()` snapshot;
// returning `null` for the initial-render case until hydration completes
// avoids the otherwise-guaranteed hydration mismatch when SSR computed a
// different "now" than the client.
function isNewMaster(createdAt: string | undefined, now: Date | null): boolean {
  if (!createdAt || now == null) return false
  const created = new Date(createdAt)
  const diffDays = (now.getTime() - created.getTime()) / (1000 * 60 * 60 * 24)
  return diffDays <= 30
}

function relativeDate(iso: string, now: Date | null): string | null {
  if (now == null) return null
  const diff = now.getTime() - new Date(iso).getTime()
  const days = Math.floor(diff / (1000 * 60 * 60 * 24))
  if (days === 0) return 'сегодня'
  if (days === 1) return 'вчера'
  if (days < 7) return `${days} дн. назад`
  const weeks = Math.floor(days / 7)
  if (weeks < 5) return `${weeks} нед. назад`
  const months = Math.floor(days / 30)
  return `${months} мес. назад`
}

function pluralize(n: number, one: string, few: string, many: string) {
  const abs = Math.abs(n) % 100
  const last = abs % 10
  if (abs > 10 && abs < 20) return many
  if (last > 1 && last < 5) return few
  if (last === 1) return one
  return many
}

export function FavoriteMasterCard({ card, index }: { card: FavoriteMasterCardType; index?: number }) {
  const router = useRouter()
  const master = card.master
  const { motionOK, slowConnection } = useMotion()
  const { isSeen, markSeen } = useSeenIds('masters')
  const motion = cardEnter({ index, motionOK, seen: isSeen(master.id) })
  // F5 — SSR-safe "now" for the new-badge + relative-date display. The
  // helpers above accept `Date | null` and degrade gracefully during the
  // first render; `useToday()` flips to a real Date after hydration.
  const now = useToday()

  useEffect(() => { if (!motionOK) markSeen(master.id) }, [motionOK, master.id, markSeen])

  const activeServices = master.services.filter((s) => s.active)
  const minPrice = activeServices
    .filter((s) => s.price > 0)
    .map((s) => s.price)
    .sort((a, b) => a - b)[0]

  const gradientIdx = master.id ? master.id.charCodeAt(0) % GRADIENTS.length : 0
  const href = master.slug ? `/m/${master.slug}` : `/masters/${master.id}`

  function handleRebook() {
    track('favorite_card_rebook_clicked', { masterId: master.id })
    router.push(`/masters/${master.id}?serviceId=${card.lastBookedServiceId}&source=rebook`)
  }

  function handleCardClick() {
    router.push(href)
  }

  return (
    <div
      data-testid={`favorite-card-${master.id}`}
      role="button"
      tabIndex={0}
      onClick={handleCardClick}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleCardClick() } }}
      onAnimationEnd={() => markSeen(master.id)}
      onPointerEnter={() => { if (!slowConnection) router.prefetch(href) }}
      onFocus={() => { if (!slowConnection) router.prefetch(href) }}
      className={cn(
        'group flex flex-col overflow-hidden rounded-2xl border bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 cursor-pointer',
        'border-rest',
        'hover:shadow-[var(--shadow-lifted)]',
        pressable({ motionOK }),
        motion.className,
      )}
      style={motion.style}
    >
      {/* ═══ IMAGE ZONE ═══ */}
      <div className="relative aspect-[3/2] overflow-hidden">
        {master.avatarUrl ? (
          <Image
            src={master.avatarUrl}
            alt={master.displayName}
            fill
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div
            className="absolute inset-0 transition-transform duration-500 group-hover:scale-105"
            style={{ background: GRADIENTS[gradientIdx] }}
          >
            <div className="flex h-full items-center justify-center">
              <span className="font-display text-4xl font-bold text-white/60">{initials(master.displayName)}</span>
            </div>
          </div>
        )}

        {/* Subtle bottom gradient for depth */}
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/15 to-transparent" />

        {/* Favorite button — glass overlay top-right */}
        <div className="absolute right-3 top-3 z-10">
          <FavoriteButton masterId={master.id} size="sm" source="favorites_page" />
        </div>

        {master.onVacation ? (
          <div className="absolute left-3 top-3 rounded-full bg-state-error/90 px-2.5 py-1 text-[10px] font-bold text-white">
            В отпуске
          </div>
        ) : isNewMaster(master.createdAt, now) && (
          <span className="absolute left-3 top-3 rounded-full bg-white/20 px-2.5 py-1 text-[10px] font-bold text-white/90 backdrop-blur-sm">NEW</span>
        )}

        {/* Distance badge — bottom-left on image */}
        {master.distanceKm != null && (
          <div data-testid="distance-badge" className="absolute bottom-3 left-3 flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-md">
            <MapPin size={11} />
            {master.distanceKm < 1
              ? `${Math.round(master.distanceKm * 1000)} м`
              : `${master.distanceKm.toFixed(1)} км`}
          </div>
        )}
      </div>

      {/* ═══ INFO ZONE ═══ */}
      <div className="flex flex-1 flex-col p-5">
        {/* Name + Rating row */}
        <div className="flex items-start justify-between gap-2">
          <p data-testid="master-card-name" className="font-display text-base font-bold leading-tight text-foreground sm:text-lg">
            {master.displayName}
          </p>
          {master.averageRating != null && master.reviewCount > 0 && (
            <div className="flex shrink-0 items-center gap-1">
              <svg width="14" height="14" viewBox="0 0 14 14" className="fill-accent shrink-0">
                <path d="M7 1.5l1.6 3.3 3.6.5-2.6 2.5.6 3.6L7 9.7l-3.2 1.7.6-3.6-2.6-2.5 3.6-.5L7 1.5z" />
              </svg>
              <span className="text-sm font-bold text-foreground">{master.averageRating.toFixed(1)}</span>
              <span className="text-xs text-text-muted">({master.reviewCount})</span>
            </div>
          )}
        </div>

        {/* City */}
        {master.city && (
          <p className="mt-0.5 flex items-center gap-1 text-xs text-text-muted">
            <MapPin size={11} className="shrink-0" />
            {master.city}
          </p>
        )}

        {/* Bio */}
        {master.bio && (
          <p className="mt-1 text-xs text-text-secondary line-clamp-2">{master.bio}</p>
        )}

        {/* Service chips — up to 3 active + overflow */}
        {activeServices.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {activeServices.slice(0, 3).map((s) => (
              <span key={s.id} className="rounded-full border border-border-rest bg-surface-tinted px-2 py-0.5 text-[11px] text-text-secondary">
                {s.title}
              </span>
            ))}
            {activeServices.length > 3 && (
              <span className="rounded-full border border-border-rest bg-surface-tinted px-2 py-0.5 text-[11px] text-text-secondary">
                +{activeServices.length - 3}
              </span>
            )}
          </div>
        )}

        {/* Min price */}
        {minPrice != null && (
          <p className="mt-2 text-xs font-medium text-text-muted">от {minPrice.toLocaleString('ru-RU')} ₽</p>
        )}

        {/* Badges */}
        {master.badges && master.badges.length > 0 && (() => {
          const BADGE_CONFIG: Record<string, { label: string }> = {
            experienced: { label: 'Опытный' },
            top_rated: { label: 'Топ рейтинг' },
          }
          const visibleBadges = master.badges.filter((b) => b !== 'phone_verified' && BADGE_CONFIG[b])
          return visibleBadges.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1">
              {visibleBadges.map((badge) => (
                <span
                  key={badge}
                  data-testid={`badge-${badge}`}
                  className="rounded-full bg-surface-tinted px-2 py-0.5 text-[11px] font-medium text-primary"
                >
                  {/* Wave 11a — `visibleBadges` is BADGE_CONFIG-filtered above. */}
                  {BADGE_CONFIG[badge]!.label}
                </span>
              ))}
            </div>
          ) : null
        })()}

        {/* Featured badge */}
        {master.featured && (
          <span className="mt-2 inline-block rounded-full bg-gold/10 px-2 py-0.5 text-[11px] font-bold text-gold">Рекомендуем</span>
        )}

        {/* Next slot */}
        {master.nextSlotAt && (
          <p data-testid="next-slot" className="mt-2 flex items-center gap-1 text-xs text-state-success">
            <Clock size={12} />
            {formatNextSlot(master.nextSlotAt, master.timezone)}
          </p>
        )}

        {isNewMaster(master.createdAt, now) && (
          <span className="mt-2 text-[11px] italic text-text-placeholder">Недавно на Qleex</span>
        )}

        {/* ── Visit info (favorites-only) ── */}
        {(card.lastBookedServiceTitle || card.completedBookingsCount > 0) && (
          <div className="mt-3 rounded-xl bg-surface-tinted/60 px-3 py-2">
            {card.lastBookedServiceTitle && card.lastBookedAt && (
              <p className="text-xs text-text-secondary">
                <span className="font-medium">{card.lastBookedServiceTitle}</span>
                <span className="text-text-muted"> · {relativeDate(card.lastBookedAt, now) ?? ''}</span>
              </p>
            )}
            {card.completedBookingsCount > 0 && (
              <p data-testid="visit-count" className="text-[11px] text-text-muted mt-0.5">
                Вы были {card.completedBookingsCount} {pluralize(card.completedBookingsCount, 'раз', 'раза', 'раз')}
              </p>
            )}
          </div>
        )}

        {/* Spacer + Book button */}
        <div className="flex-1" />
        <button
          data-testid="master-card-book-btn"
          className="mt-4 w-full rounded-full bg-primary py-3 text-sm font-bold text-white shadow-[0_2px_8px_rgba(var(--raw-violet-rgb),0.25)] transition-colors hover:bg-primary/90"
          onClick={(e) => {
            e.stopPropagation()
            if (card.canBookAgain) {
              handleRebook()
            } else {
              handleCardClick()
            }
          }}
        >
          {card.canBookAgain ? 'Записаться снова' : 'Записаться'}
        </button>
      </div>
    </div>
  )
}
