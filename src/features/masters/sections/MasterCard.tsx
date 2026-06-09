'use client'

// F101: migrated to `next/image` (prod hosts now in next.config.ts remotePatterns).

import Image from 'next/image'
import { cn } from '@/lib/utils'
import { Clock, MapPin } from 'lucide-react'
import { CARD_GRADIENTS } from '@/features/masters/constants'
import { useToday } from '@/hooks/useToday'
import { initials } from '@/lib/format'

/* ── Time formatting ──────────────────────────────────────────────── */

function formatNextSlot(iso: string, now: Date | null): string {
  if (!now) return ''
  const d = new Date(iso)
  const diffH = Math.round((d.getTime() - now.getTime()) / 3600000)

  if (diffH <= 0) return 'Свободен сейчас'
  if (diffH < 24) return `Ближайшее через ${diffH} ч`

  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })
}

/* ── Types ────────────────────────────────────────────────────────── */

function isNewMaster(createdAt: string | undefined, now: Date | null): boolean {
  if (!createdAt || !now) return false
  const created = new Date(createdAt)
  const diffDays = (now.getTime() - created.getTime()) / (1000 * 60 * 60 * 24)
  return diffDays <= 30
}

interface MasterCardMaster {
  id: string
  displayName: string
  avatarUrl?: string
  bio?: string
  city: string
  services: { id: string; title: string; price: number; active: boolean }[]
  averageRating?: number
  reviewCount: number
  premium: boolean
  featured: boolean
  slug?: string
  nextSlotAt?: string
  distanceKm?: number
  onVacation?: boolean
  salonName?: string
  createdAt?: string
  workingSince?: number
}

interface MasterCardProps {
  readonly master: MasterCardMaster
  readonly featured?: boolean
  readonly index?: number
  readonly onTap?: () => void
  readonly onBook?: () => void
}

/* ── Component ────────────────────────────────────────────────────── */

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
  return `${n} ${unit}`
}

export function MasterCard({ master, featured, index, onTap, onBook }: MasterCardProps) {
  const today = useToday()
  const activeServices = master.services.filter(s => s.active)
  const specialty = activeServices[0]?.title
  const minPrice = activeServices
    .filter(s => s.price > 0)
    .map(s => s.price)
    .sort((a, b) => a - b)[0]

  const gradientIdx = master.id.charCodeAt(0) % CARD_GRADIENTS.length
  const isFeatured = featured || master.featured

  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <article
      role={onTap ? 'button' : undefined}
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={onTap ? 0 : undefined}
      onClick={onTap}
      onKeyDown={onTap ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onTap() } } : undefined}
      className={cn(
        'group relative flex flex-col overflow-hidden rounded-3xl bg-white transition-all duration-[400ms]',
        'hover:-translate-y-1.5 hover:shadow-[0_12px_40px_rgba(var(--raw-violet-rgb),0.1),0_4px_12px_rgba(0,0,0,0.04)]',
        onTap && 'cursor-pointer',
        isFeatured
          ? 'border border-accent/15 shadow-[0_4px_20px_rgba(var(--raw-gold-rgb),0.08)]'
          : 'border border-border-rest shadow-[0_1px_4px_rgba(0,0,0,0.03)]',
        isFeatured && 'hover:border-accent/30',
        master.onVacation && 'opacity-65',
      )}
      style={index != null ? { animationDelay: `${Math.min(index * 60, 400)}ms` } : undefined}
    >
      {/* ═══ PHOTO WINDOW ═══ */}
      <div className="relative h-[200px] overflow-hidden sm:h-[240px]">
        {master.avatarUrl ? (
          // `fill` lets the parent's fixed h-[200px]/sm:h-[240px] own dimensions.
          // `sizes` matches the catalog mobile/desktop breaks for responsive AVIF/WebP.
          <Image
            src={master.avatarUrl}
            alt={master.displayName}
            fill
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]"
          />
        ) : (
          <div
            className="absolute inset-0 flex items-center justify-center transition-transform duration-700 ease-out group-hover:scale-[1.06]"
            style={{ background: CARD_GRADIENTS[gradientIdx] }}
          >
            <span className="select-none font-display text-[52px] font-bold text-white/15">
              {initials(master.displayName)}
            </span>
          </div>
        )}

        {/* Cinematic bottom gradient */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/10 to-transparent" />

        {/* Glass rating badge */}
        {master.averageRating != null && master.reviewCount > 0 && (
          <div className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full border border-white/12 bg-white/20 px-2.5 py-1.5 backdrop-blur-xl">
            <svg width="12" height="12" viewBox="0 0 14 14" className="shrink-0 fill-accent">
              <path d="M7 1.5l1.6 3.3 3.6.5-2.6 2.5.6 3.6L7 9.7l-3.2 1.7.6-3.6-2.6-2.5 3.6-.5L7 1.5z" />
            </svg>
            <span className="text-[13px] font-bold text-white">{master.averageRating.toFixed(1)}</span>
            <span className="text-[11px] text-white/60">({master.reviewCount})</span>
          </div>
        )}

        {master.onVacation ? (
          <div className="absolute left-3 top-3 z-10 rounded-full bg-state-error/90 px-2.5 py-1 text-[10px] font-bold text-white">
            В отпуске
          </div>
        ) : isNewMaster(master.createdAt, today) && (
          <span className="absolute right-3 top-3 z-10 rounded-full bg-white/20 px-2.5 py-1 text-[10px] font-bold text-white/90 backdrop-blur-sm">NEW</span>
        )}

        {/* Distance — bottom right */}
        {master.distanceKm != null && (
          <div className="absolute bottom-3 right-3 flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-lg">
            <MapPin size={11} />
            {master.distanceKm < 1
              ? `${Math.round(master.distanceKm * 1000)} м`
              : `${master.distanceKm.toFixed(1)} км`}
          </div>
        )}

        {/* Featured glow accent — top edge */}
        {isFeatured && (
          <div
            className="absolute inset-x-0 top-0 z-10 h-[2px]"
            style={{ background: 'var(--gradient-brand)' }}
          />
        )}
      </div>

      {/* ═══ PLACARD ═══ */}
      <div className="flex flex-1 flex-col px-5 pb-5 pt-[18px]">
        {/* Name */}
        <h3 className="font-display text-[17px] font-semibold leading-tight text-foreground">
          {master.displayName}
        </h3>

        {/* Specialty + City */}
        <div className="mt-2 flex items-center gap-2">
          {specialty && (
            <span className="text-[13px] font-semibold text-primary">{specialty}</span>
          )}
          {specialty && master.city && (
            <span className="text-[8px] text-border-interactive">●</span>
          )}
          <span className="text-[13px] text-text-muted">{master.city}</span>
          {experienceYears(master.workingSince) != null && (
            <>
              <span className="text-[8px] text-border-interactive">●</span>
              <span className="text-[13px] text-text-muted">опыт {experienceYears(master.workingSince)}</span>
            </>
          )}
        </div>

        {/* Salon badge */}
        {master.salonName && (
          <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-surface-tinted px-2.5 py-0.5 text-[11px] font-medium text-text-secondary">
            🏢 {master.salonName}
          </span>
        )}

        {/* Next slot */}
        {master.nextSlotAt && !master.onVacation && (
          <div className="mt-3 flex items-center gap-1.5 text-[12px] font-semibold text-state-success">
            <Clock size={13} className="shrink-0" />
            <span suppressHydrationWarning>{formatNextSlot(master.nextSlotAt, today)}</span>
          </div>
        )}

        {isNewMaster(master.createdAt, today) && (
          <span className="mt-2 text-[11px] italic text-text-placeholder">Недавно на Qleex</span>
        )}

        {/* Spacer */}
        <div className="flex-1" />

        {/* Divider + CTA row */}
        <div className="mt-4 border-t border-border-rest" />
        <div className="flex items-center justify-between gap-3 pt-4">
          {minPrice ? (
            <span className="font-display text-[16px] font-semibold text-foreground">
              от {minPrice.toLocaleString('ru-RU')} ₽
            </span>
          ) : (
            <span />
          )}
          <button
            className="rounded-full bg-primary px-[22px] py-2.5 text-[13px] font-bold text-white transition-all duration-200 hover:bg-primary/90 hover:shadow-[0_4px_12px_rgba(var(--raw-violet-rgb),0.3)] active:scale-[0.97]"
            onClick={(e) => { e.stopPropagation(); onBook?.() }}
          >
            Записаться
          </button>
        </div>
      </div>
    </article>
  )
}

/* ── Skeleton ─────────────────────────────────────────────────────── */

export function MasterCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-3xl border border-border-rest bg-white">
      <div className="h-[200px] motion-shimmer sm:h-[240px]" />
      <div className="space-y-3 px-5 pb-5 pt-[18px]">
        <div className="h-[18px] w-3/5 rounded-full motion-shimmer" />
        <div className="flex gap-2">
          <div className="h-[14px] w-16 rounded-full motion-shimmer" />
          <div className="h-[14px] w-12 rounded-full motion-shimmer" />
        </div>
        <div className="border-t border-border-rest" />
        <div className="flex items-center justify-between pt-1">
          <div className="h-[16px] w-20 rounded-full motion-shimmer" />
          <div className="h-10 w-24 rounded-full motion-shimmer" />
        </div>
      </div>
    </div>
  )
}
