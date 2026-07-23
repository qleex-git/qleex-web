'use client'

// F101: migrated to `next/image` once the prod image hosts (Yandex Object
// Storage qleex-media + cdn.qleex.com) were added to next.config.ts
// `remotePatterns`. Image Optimizer now serves AVIF/WebP and reserves
// dimensions to prevent CLS on the catalog grid.

import { useEffect } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMotion } from '@/components/shared/MotionProvider'
import { useSeenIds } from '@/hooks/useSeenIds'
import { useToday } from '@/hooks/useToday'
import { cardEnter, pressable } from '@/lib/motion'
import { cn } from '@/lib/utils'
import { Clock, MapPin, Camera, Sparkles } from 'lucide-react'
import { FavoriteButton } from '@/components/shared/FavoriteButton'
import { Card } from '@/components/ui/card'
import { MasterCardPortfolio } from '@/components/shared/MasterCardPortfolio'
import { SocialProofChip } from '@/components/shared/SocialProofChip'
import { formatNextSlot, formatSlotTime } from '@/lib/format'
import { formatDistance } from '@/lib/location/format-distance'
import type { MasterProfileSummary } from '@/types/api'

/* ── Gradient fallbacks for masters without photos ── */
const GRADIENTS = [
  'var(--gradient-avatar-1)',
  'var(--gradient-avatar-2)',
  'var(--gradient-avatar-3)',
  'var(--gradient-avatar-4)',
  'var(--gradient-avatar-5)',
]

function initials(name: string) {
  return name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()
}

function isNewMaster(createdAt: string | undefined, now: Date | null): boolean {
  if (!createdAt || !now) return false
  const created = new Date(createdAt)
  const diffDays = (now.getTime() - created.getTime()) / (1000 * 60 * 60 * 24)
  return diffDays <= 30
}

/** "опыт N лет/года/год" from a starting year, or null if < 1 year / unset. */
function experienceYears(workingSince?: number): string | null {
  if (workingSince == null) return null
  const n = new Date().getFullYear() - workingSince
  if (n < 1) return null
  const mod10 = n % 10
  const mod100 = n % 100
  const unit = mod10 === 1 && mod100 !== 11 ? 'год'
    : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14) ? 'года'
    : 'лет'
  return `опыт ${n} ${unit}`
}

export function MasterCard({ master, featured, index, compact, linkSource }: { master: MasterProfileSummary; featured?: boolean; index?: number; compact?: boolean; linkSource?: string }) {
  const router = useRouter()
  const { motionOK, slowConnection } = useMotion()
  const { isSeen, markSeen } = useSeenIds('masters')
  const today = useToday()
  const motion = cardEnter({ index, motionOK, seen: isSeen(master.id) })

  useEffect(() => { if (!motionOK) markSeen(master.id) }, [motionOK, master.id, markSeen])

  const activeServices = master.services.filter((s) => s.active)
  const minPrice = activeServices
    .filter((s) => s.price > 0)
    .map((s) => s.price)
    .sort((a, b) => a - b)[0]

  const gradientIdx = master.id ? master.id.charCodeAt(0) % GRADIENTS.length : 0
  const baseHref = master.slug ? `/m/${master.slug}` : `/masters/${master.id}`
  // Channel attribution: the booking flow reads ?source= from the URL (see useBookingFlow).
  const href = linkSource ? `${baseHref}?source=${linkSource}` : baseHref

  return (
    // A11y: the card is a mouse-convenience click TARGET, not a control.
    // It used to be role="button" + tabIndex={0} while also containing the
    // real <a> around the master name → two tab stops to the same URL and a
    // "button" announced as the parent of a link. The anchor stays (it is the
    // only crawlable path from the catalog into the profile, i.e. the SEO link
    // equity), so the redundant widget semantics on the wrapper go instead.
    //
    // Why NOT the stretched-overlay variant of the link-overlay pattern: the
    // image zone is a swipeable portfolio carousel (MasterCardPortfolio). An
    // absolutely-positioned anchor spanning the card would sit on top of it and
    // swallow the drag/swipe pointer sequence, and every nested control
    // (favorite, slot chips, «Записаться») would need a z-index rescue. Dropping
    // role/tabIndex/onKeyDown achieves the same "one announced control" result
    // with zero stacking risk, and keeps the existing stopPropagation contract
    // of the nested buttons meaningful (they still must not bubble into the
    // wrapper's router.push).
    //
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events -- keyboard users get the real <a> on the name (and the «Записаться» button); the wrapper must NOT be a second tab stop to the same href
    <div
      data-testid={`master-card-${master.id}`}
      onClick={() => router.push(href)}
      onAnimationEnd={() => markSeen(master.id)}
      onPointerEnter={() => { if (!slowConnection) router.prefetch(href) }}
      onFocus={() => { if (!slowConnection) router.prefetch(href) }}
      className={cn(
        'group flex flex-col overflow-hidden rounded-2xl border bg-card shadow-sm transition-all duration-300 hover:-translate-y-1 cursor-pointer',
        featured ? 'border-accent/30' : 'border-rest',
        'hover:shadow-[var(--shadow-lifted)]',
        pressable({ motionOK }),
        motion.className,
      )}
      style={motion.style}
    >
      {/* ═══ IMAGE ZONE ═══ */}
      {/* The big image is the master's PORTFOLIO (swipe carousel) on every
          breakpoint — the avatar shows small in the info zone below. No public
          photos → gradient "Фото скоро появятся" placeholder. */}
      <div className={cn('relative overflow-hidden', compact ? 'aspect-[2/1]' : 'h-52 sm:h-60')}>
        {master.portfolioPreview && master.portfolioPreview.length > 0 ? (
          <MasterCardPortfolio photos={master.portfolioPreview} alt={master.displayName} />
        ) : (
          <div className="absolute inset-0" style={{ background: GRADIENTS[gradientIdx] }}>
            <div className="flex h-full flex-col items-center justify-center gap-2 text-white/75">
              <Camera size={26} className="opacity-70" />
              <span className="text-xs font-medium">Фото скоро появятся</span>
            </div>
          </div>
        )}

        {/* Subtle bottom gradient for depth (never intercepts carousel taps). */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/15 to-transparent" />

        {/* Favorite button — glass overlay top-right */}
        <div className="absolute right-3 top-3 z-10">
          <FavoriteButton masterId={master.id} size="sm" source="card" />
        </div>

        {master.onVacation ? (
          <div className="absolute left-3 top-3 rounded-full bg-state-error-solid/90 px-2.5 py-1 text-2xs font-bold text-white">
            В отпуске
          </div>
        ) : isNewMaster(master.createdAt, today) && (
          <span className="absolute left-3 top-3 rounded-full bg-black/35 px-2.5 py-1 text-2xs font-bold uppercase tracking-wide text-white backdrop-blur-md">NEW</span>
        )}

        {/* Distance badge — bottom-left on image */}
        {formatDistance(master.distanceKm) && (
          <div data-testid="master-distance" className="absolute bottom-3 left-3 flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-md">
            <MapPin size={11} />
            {formatDistance(master.distanceKm)}
          </div>
        )}
      </div>

      {/* ═══ INFO ZONE ═══ */}
      <div className="flex flex-1 flex-col p-5">
        {/* Identity block — avatar vertically centred against a name + location
            stack (name and city read as one unit instead of an L-shape). The
            big image above is portfolio on every breakpoint, so the avatar lives
            here at the head of the info zone. */}
        <div className="flex items-center gap-3">
          <div className="shrink-0">
            {master.avatarUrl ? (
              <Image
                src={master.avatarUrl}
                alt={master.displayName}
                width={48}
                height={48}
                sizes="48px"
                className="h-12 w-12 rounded-full object-cover ring-1 ring-border-rest shadow-sm"
              />
            ) : (
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-tinted font-display text-base font-bold text-primary ring-1 ring-border-rest">
                {initials(master.displayName)}
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              {/* Имя — НАСТОЯЩАЯ ссылка, а не только onClick на карточке.
                  Карточка целиком остаётся кликабельной (role="button" +
                  router.push), но без единого <a href> у краулера не было НИ
                  ОДНОГО пути с посадочной на профиль мастера: страницы
                  индексировались, а вес на профили не передавался. Клик по
                  имени не должен всплывать в обработчик карточки — иначе
                  навигация уходит дважды. */}
              <p data-testid="master-card-name" className="min-w-0 flex-1 truncate font-display text-base font-bold leading-tight text-foreground sm:text-xl">
                <Link href={href} onClick={(e) => e.stopPropagation()} className="outline-none hover:underline focus-visible:underline">
                  {master.displayName}
                </Link>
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
            {master.city && (
              <p className="mt-0.5 flex items-center gap-1 text-xs text-text-muted">
                <MapPin size={11} className="shrink-0" />
                <span className="min-w-0 truncate">{master.city}</span>
                {experienceYears(master.workingSince) && (
                  <>
                    <span className="shrink-0 text-2xs text-border-interactive">●</span>
                    <span className="shrink-0">{experienceYears(master.workingSince)}</span>
                  </>
                )}
              </p>
            )}
            {/* Landmark hint ("Рядом с м. …") — orientation cue like Avito/2GIS.
                Rendered as a sub-line (no second MapPin) so it doesn't read as a
                duplicate of the city row above; suppressed if it equals the city. */}
            {master.landmark && master.landmark !== master.city && (
              <p className="mt-0.5 truncate pl-[15px] text-xs text-text-muted">{master.landmark}</p>
            )}
          </div>
        </div>

        {/* Bio */}
        {master.bio && (
          <p className="mt-1 text-xs text-text-secondary line-clamp-2">{master.bio}</p>
        )}

        {/* Service chips — up to 3 active + overflow */}
        {activeServices.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {activeServices.slice(0, 3).map((s) => (
              <span key={s.id} className="rounded-full border border-border-rest bg-surface-tinted px-2 py-0.5 text-xs text-text-secondary">
                {s.title}
              </span>
            ))}
            {activeServices.length > 3 && (
              <span className="rounded-full border border-border-rest bg-surface-tinted px-2 py-0.5 text-xs text-text-secondary">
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
            verified: { label: '✓ Проверенный' },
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
                  className="rounded-full bg-surface-tinted px-2 py-0.5 text-xs font-medium text-primary"
                >
                  {/* Wave 11a — `visibleBadges` is filtered above by
                      `BADGE_CONFIG[b]` truthiness, so the entry exists. */}
                  {BADGE_CONFIG[badge]!.label}
                </span>
              ))}
            </div>
          ) : null
        })()}

        {/* Featured badge */}
        {featured && (
          <span className="mt-2 inline-block rounded-full bg-surface-gold px-2 py-0.5 text-xs font-bold text-text-gold">Рекомендуем</span>
        )}

        {/* Bookable slot chips (availability mode) — clicking a time opens the
            profile on that date so the user can confirm the booking. The slot is
            re-verified server-side at booking creation (it may be taken since the
            catalog was cached), so a stale chip degrades gracefully there. */}
        {master.availableSlotsPreview && master.availableSlotsPreview.length > 0 ? (
          <div data-testid="slot-chips" className="mt-2 flex flex-wrap gap-1.5">
            {master.availableSlotsPreview.map((iso) => {
              // Derive the date in the MASTER's tz so the profile opens on the
              // right day. Fall back to UTC (not the viewer's local tz) when the
              // master timezone is missing, to avoid an off-by-one for far tz.
              const dateParam = new Intl.DateTimeFormat('sv-SE', {
                year: 'numeric', month: '2-digit', day: '2-digit',
                timeZone: master.timezone ?? 'UTC',
              }).format(new Date(iso))
              const sep = href.includes('?') ? '&' : '?'
              const goToSlot = () => router.push(`${href}${sep}date=${dateParam}&slot=${encodeURIComponent(iso)}`)
              return (
                <button
                  key={iso}
                  className="rounded-lg border border-border-focus bg-surface-tinted px-2.5 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-white"
                  onClick={(e) => { e.stopPropagation(); goToSlot() }}
                  // Stop Enter/Space from also triggering the card's keydown
                  // handler (which would navigate to the bare profile and clobber
                  // the slot deep-link).
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); goToSlot() }
                  }}
                >
                  {formatSlotTime(iso, master.timezone)}
                </button>
              )
            })}
          </div>
        ) : master.nextSlotAt && (
          /* Non-availability mode (or no in-window slots): generic next-available hint. */
          <p data-testid="next-slot" className="mt-2 flex items-center gap-1 text-xs text-state-success">
            <Clock size={12} />
            {formatNextSlot(master.nextSlotAt, master.timezone)}
          </p>
        )}

        {/* T6-1 — Social proof nudge (activity or popularity). Renders at
            most one chip per card; returns null when no signal qualifies. */}
        <div className="mt-2">
          <SocialProofChip
            lastActiveAt={master.lastActiveAt}
            favoritesCount={master.favoritesCount}
            bookingsLast30d={master.bookingsLast30d}
            avgResponseMinutes={master.avgResponseMinutes}
            chatResponseMinutes={master.chatResponseMinutes}
            now={today ?? undefined}
          />
        </div>

        {isNewMaster(master.createdAt, today) && (
          <span className="mt-3 inline-flex w-fit items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
            <Sparkles size={11} className="shrink-0" />
            Недавно на Qleex
          </span>
        )}

        {/* Spacer + Book button */}
        <div className="flex-1" />
        <button
          data-testid="master-card-book-btn"
          className="mt-4 w-full rounded-full bg-gradient-to-br from-primary to-primary/80 py-3.5 text-sm font-bold text-white shadow-[var(--shadow-brand-lg)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[var(--shadow-brand-xl)] active:translate-y-0"
          onClick={(e) => { e.stopPropagation(); router.push(href) }}
        >
          Записаться
        </button>
      </div>
    </div>
  )
}

export function MasterCardSkeleton() {
  return (
    <Card variant="flat" padding="none" className="overflow-hidden shadow-sm">
      <div className="h-52 motion-shimmer sm:h-60" />
      <div className="space-y-3 p-5">
        <div className="flex items-start justify-between gap-2">
          <div className="h-5 w-32 rounded-full motion-shimmer" />
          <div className="h-4 w-12 rounded-full motion-shimmer" />
        </div>
        <div className="h-3 w-20 rounded-full motion-shimmer" />
        <div className="h-3 w-24 rounded-full motion-shimmer" />
        <div className="h-11 w-full rounded-full motion-shimmer" />
      </div>
    </Card>
  )
}
