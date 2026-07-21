import { useMemo } from 'react'
import { useToday } from '@/hooks/useToday'
import { formatLastActive, initials as _initials } from '@/lib/format'
import { groupScheduleHours } from '@/app/master/schedule/schedule-utils'
import type { MasterProfile, Review, MasterSchedule } from '@/types/api'

/* ── Helpers ───────────────────────────────────────────────────────── */

function toSectionReview(r: Review) {
  return {
    id: r.id,
    rating: r.rating,
    text: r.text,
    clientName: r.clientName ?? 'Клиент',
    createdAt: r.createdAt,
    masterReply:
      r.masterReply && r.masterReplyAt
        ? { text: r.masterReply, createdAt: r.masterReplyAt }
        : undefined,
  }
}

const BADGE_LABELS: Record<string, string> = {
  experienced: 'Опытный мастер',
  top_rated: 'Топ рейтинг',
}

export const DAY_SHORT: Record<string, string> = {
  MONDAY: 'Пн', TUESDAY: 'Вт', WEDNESDAY: 'Ср',
  THURSDAY: 'Чт', FRIDAY: 'Пт', SATURDAY: 'Сб', SUNDAY: 'Вс',
}

export const DAY_ORDER = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'] as const

export function trimSeconds(time: string): string {
  return time.replace(/:\d{2}$/, '')
}

export { _initials as initials }

/* ── Hook ──────────────────────────────────────────────────────────── */

export interface MasterProfileDerived {
  previewReviews: ReturnType<typeof toSectionReview>[]
  activeServices: MasterProfile['services']
  scheduleMap: Map<string, MasterSchedule>
  /**
   * Weekday → every working window of that day, already formatted
   * («09:00 – 13:00, 15:00 – 19:00»). Prefer this over `scheduleMap` for
   * display: a master can split a day into several windows, and `scheduleMap`
   * keeps only the last row of such a day.
   */
  scheduleHours: Map<string, string>
  todayKey: string
  lastActiveLabel: string | null
  isOnline: boolean
  visibleBadges: string[]
  specialty: string | undefined
  hasBio: boolean
}

export function useMasterProfileData(
  master: MasterProfile,
  reviews?: Review[],
): MasterProfileDerived {
  const previewReviews = useMemo(() => (reviews?.slice(0, 3) ?? []).map(toSectionReview), [reviews])
  const activeServices = useMemo(() => master.services.filter((s) => s.active), [master.services])
  const scheduleMap = useMemo(() => new Map(master.schedule.map(s => [s.dayOfWeek, s])), [master.schedule])
  const scheduleHours = useMemo(() => groupScheduleHours(master.schedule), [master.schedule])
  // F129: SSR-safe weekday key. Empty string during initial render so the
  // schedule "today" highlight defers to client mount instead of producing
  // a hydration warning. Memoised so dependents don't re-cluster downstream.
  const today = useToday()
  const todayKey = useMemo(
    () => (today ? today.toLocaleDateString('en-US', { weekday: 'long' }).toUpperCase() : ''),
    [today],
  )
  const lastActiveLabel = master.lastActiveAt ? formatLastActive(master.lastActiveAt) : null
  const isOnline = lastActiveLabel === 'Онлайн'
  const visibleBadges = useMemo(() => master.badges.filter(b => BADGE_LABELS[b]), [master.badges])
  const specialty = activeServices[0]?.title
  const hasBio = master.bio != null && master.bio.length > 0

  return {
    previewReviews,
    activeServices,
    scheduleMap,
    scheduleHours,
    todayKey,
    lastActiveLabel,
    isOnline,
    visibleBadges,
    specialty,
    hasBio,
  }
}

export { BADGE_LABELS }
