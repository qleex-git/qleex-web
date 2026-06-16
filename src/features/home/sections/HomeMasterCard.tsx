'use client'

// F101: migrated to `next/image` (prod hosts in next.config.ts remotePatterns).

import { useEffect } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { MasterCardPortfolio } from '@/components/shared/MasterCardPortfolio'
import { useMotion } from '@/components/shared/MotionProvider'
import { useSeenIds } from '@/hooks/useSeenIds'
import { useToday } from '@/hooks/useToday'
import { cardEnter, pressable } from '@/lib/motion'
import { cn } from '@/lib/utils'
import { initials } from '@/lib/format'
import { MapPin } from 'lucide-react'
import type { MasterProfileSummary } from '@/types/api'

/* ── Gradient fallbacks ──────────────────────────────────────────── */

const GRADIENTS = [
  'linear-gradient(135deg, var(--raw-violet) 0%, #A78BFA 100%)',
  'linear-gradient(135deg, var(--raw-dark) 0%, var(--raw-text-deep) 100%)',
  'linear-gradient(135deg, var(--raw-gold) 0%, #F0D78C 100%)',
  'linear-gradient(135deg, #9333EA 0%, #C084FC 100%)',
  'linear-gradient(135deg, #6D28D9 0%, #A78BFA 100%)',
]

/* ── Component ────────────────────────────────────────────────────── */

/**
 * "Master joined within the last 30 days?". `today` comes from `useToday()`
 * — `null` during SSR / first render so the badge does not flicker on/off
 * during hydration. Audit-2026-05-09 Phase 8: replaces in-render `new Date()`
 * which produced different `now` on server vs. client and risked flipping the
 * badge between SSR and hydration when the boundary fell near midnight UTC.
 */
function isNewMaster(today: Date | null, createdAt?: string): boolean {
  if (!today || !createdAt) return false
  const created = new Date(createdAt)
  const diffDays = (today.getTime() - created.getTime()) / (1000 * 60 * 60 * 24)
  return diffDays <= 30
}

export function HomeMasterCard({
  master,
  index,
  // `next/image` sizes hint. Default fits the MobileCarousel layout
  // (RecommendedSection): full-card swipe < md, 2-up then 3-up grid ≥ md.
  // NearbySection renders fixed-width cards and passes an exact px value.
  imageSizes = '(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 90vw',
}: {
  master: MasterProfileSummary
  index?: number
  imageSizes?: string
}) {
  const router = useRouter()
  const { motionOK, slowConnection } = useMotion()
  const { isSeen, markSeen } = useSeenIds('masters')
  const today = useToday()
  const motion = cardEnter({ index, motionOK, seen: isSeen(master.id) })

  useEffect(() => { if (!motionOK) markSeen(master.id) }, [motionOK, master.id, markSeen])

  const specialty = master.services.find((s) => s.active)?.title
  const newBadge = isNewMaster(today, master.createdAt)

  const gradientIdx = master.id ? master.id.charCodeAt(0) % GRADIENTS.length : 0
  const href = master.slug ? `/masters/${master.slug}` : `/masters/${master.id}`

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => router.push(href)}
      // Only navigate when the card itself is focused — not when Enter/Space is
      // pressed on a nested carousel dot/arrow <button> (keydown bubbles up).
      onKeyDown={(e) => { if (e.target !== e.currentTarget) return; if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); router.push(href) } }}
      onAnimationEnd={() => markSeen(master.id)}
      onPointerEnter={() => { if (!slowConnection) router.prefetch(href) }}
      onFocus={() => { if (!slowConnection) router.prefetch(href) }}
      className={cn(
        'group flex flex-col overflow-hidden rounded-2xl border border-border-rest bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 cursor-pointer',
        'hover:shadow-[var(--shadow-lifted)]',
        pressable({ motionOK }),
        motion.className,
      )}
      style={motion.style}
    >
      {/* ═══ IMAGE ═══ */}
      <div className="relative h-40 overflow-hidden sm:h-44">
        {/* Portfolio carousel (like the catalog card) → avatar → gradient with
         * initials. isolateDrag because this card may be nested inside the
         * section's MobileCarousel / a horizontal scroller. */}
        {master.portfolioPreview && master.portfolioPreview.length > 0 ? (
          <MasterCardPortfolio
            photos={master.portfolioPreview}
            alt={master.displayName}
            isolateDrag
            sizes={imageSizes}
          />
        ) : master.avatarUrl ? (
          <Image
            src={master.avatarUrl}
            alt={master.displayName}
            fill
            sizes={imageSizes}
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

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/15 to-transparent" />

        {master.onVacation ? (
          <div className="pointer-events-none z-10 absolute left-3 top-3 rounded-full bg-state-error/90 px-2.5 py-1 text-[10px] font-bold text-white">
            В отпуске
          </div>
        ) : newBadge && (
          <span className="pointer-events-none z-10 absolute right-3 top-3 rounded-full bg-black/30 px-2.5 py-1 text-[10px] font-bold text-white/95 backdrop-blur-sm">NEW</span>
        )}
      </div>

      {/* ═══ INFO ═══ */}
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-2">
          <p className="font-display text-base font-bold leading-tight text-foreground sm:text-lg">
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

        {master.city && (
          <p className="mt-0.5 flex items-center gap-1 text-xs text-text-muted">
            <MapPin size={11} className="shrink-0" />
            {master.city}
          </p>
        )}

        {specialty && (
          <p className="mt-1 text-xs font-medium text-primary">{specialty}</p>
        )}

        {newBadge && (
          <span className="mt-1 text-[11px] italic text-text-placeholder">Недавно на Qleex</span>
        )}

        <div className="flex-1" />
      </div>
    </div>
  )
}

export function HomeMasterCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-border-rest bg-white shadow-sm">
      <div className="h-40 motion-shimmer sm:h-44" />
      <div className="space-y-3 p-5">
        <div className="flex items-start justify-between gap-2">
          <div className="h-5 w-32 rounded-full motion-shimmer" />
          <div className="h-4 w-12 rounded-full motion-shimmer" />
        </div>
        <div className="h-3 w-20 rounded-full motion-shimmer" />
        <div className="h-3 w-24 rounded-full motion-shimmer" />
      </div>
    </div>
  )
}
