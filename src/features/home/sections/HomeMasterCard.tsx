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

function initials(name: string) {
  return name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()
}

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

export function HomeMasterCard({ master, index }: { master: MasterProfileSummary; index?: number }) {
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
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); router.push(href) } }}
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
        {master.avatarUrl ? (
          <Image
            src={master.avatarUrl}
            alt={master.displayName}
            fill
            sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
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

        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/15 to-transparent" />

        {master.onVacation ? (
          <div className="absolute left-3 top-3 rounded-full bg-state-error/90 px-2.5 py-1 text-[10px] font-bold text-white">
            В отпуске
          </div>
        ) : newBadge && (
          <span className="absolute right-3 top-3 rounded-full bg-white/20 px-2.5 py-1 text-[10px] font-bold text-white/90 backdrop-blur-sm">NEW</span>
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
