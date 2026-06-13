'use client'

import { useEffect, useRef } from 'react'
import { toast } from 'sonner'
import { track } from '@/lib/analytics'
import type { MasterStats, MasterProfile } from '@/types/api'
import { toClient } from '@/lib/urls'

const STORAGE_KEY = 'qleex_milestones_v1'
const BOOKING_STEPS = [1, 10, 25, 50, 100, 250, 500, 1000]

interface Milestone {
  id: string
  message: string
  /** Significance for picking which single fresh milestone to celebrate (higher = more impressive). */
  weight: number
}

/** Every milestone the master has currently achieved. */
function achieved(stats: MasterStats): Milestone[] {
  const out: Milestone[] = []
  for (const n of BOOKING_STEPS) {
    if (stats.completedBookings >= n) out.push({ id: `booking-${n}`, message: `${n}-я запись! 🎉`, weight: n })
  }
  if (stats.reviewCount >= 1) out.push({ id: 'review-first', message: 'Первый отзыв получен ⭐', weight: 5 })
  if (stats.averageRating != null && stats.averageRating >= 5 && stats.reviewCount >= 1) {
    out.push({ id: 'rating-5', message: 'Идеальный рейтинг 5.0 ⭐', weight: 150 })
  }
  return out
}

function loadSeen(): Set<string> | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const arr = JSON.parse(raw) as string[]
    return new Set(Array.isArray(arr) ? arr : [])
  } catch {
    return null
  }
}

function saveSeen(seen: Set<string>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...seen]))
  } catch {
    /* private mode / quota — non-fatal, just no de-dup persistence */
  }
}

/**
 * Milestone toasts — cheap dopamine + word-of-mouth. On the FIRST run we baseline silently (mark
 * everything already-achieved as seen, no toast — a master with 200 past bookings shouldn't get a
 * stale "100-я запись!"). Only genuinely NEW crossings on later loads fire a celebratory toast,
 * each with a one-tap "Поделиться" so the proud moment turns into a share.
 */
export function useMilestoneToasts(stats: MasterStats | undefined, profile: MasterProfile | undefined) {
  const firedRef = useRef(false)

  useEffect(() => {
    // Wait for BOTH stats and profile — firing before profile resolves would permanently lose the
    // share-action URL (the firedRef guard would block the re-run once profile arrives).
    if (!stats || !profile || firedRef.current) return
    firedRef.current = true

    const all = achieved(stats)
    const seen = loadSeen()

    if (seen === null) {
      // First ever run on this device — establish the baseline, celebrate nothing retroactively.
      saveSeen(new Set(all.map((m) => m.id)))
      return
    }

    const fresh = all.filter((m) => !seen.has(m.id))
    if (fresh.length === 0) return
    // Celebrate only the most significant new milestone (by weight); record all so none re-fire.
    const top = fresh.reduce((a, b) => (b.weight > a.weight ? b : a))
    const shareUrl = profile.slug ? `${toClient(`/m/${encodeURIComponent(profile.slug)}`)}?source=shared` : null
    toast.success(top.message, {
      duration: 8000,
      action: shareUrl
        ? {
            label: 'Поделиться',
            onClick: () => {
              track('share_tapped', { source: 'milestone', method: 'native', slug: profile.slug })
              if (navigator.share) void navigator.share({ text: top.message, url: shareUrl }).catch(() => {})
              else void navigator.clipboard?.writeText(shareUrl).catch(() => {})
            },
          }
        : undefined,
    })
    track('milestone_reached', { milestone: top.id })
    fresh.forEach((m) => seen.add(m.id))
    saveSeen(seen)
  }, [stats, profile])
}
