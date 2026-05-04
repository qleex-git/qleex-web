import { useMemo } from 'react'
import { useToday } from '@/hooks/useToday'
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

function formatLastActive(iso: string): string | null {
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60_000)
  if (mins < 5) return 'Онлайн'
  if (mins < 60) return `Был(а) ${mins} мин назад`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `Был(а) ${hours} ч назад`
  return null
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

export function initials(name: string): string {
  return name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()
}

/* ── Hook ──────────────────────────────────────────────────────────── */

export interface MasterProfileDerived {
  previewReviews: ReturnType<typeof toSectionReview>[]
  activeServices: MasterProfile['services']
  scheduleMap: Map<string, MasterSchedule>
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
    todayKey,
    lastActiveLabel,
    isOnline,
    visibleBadges,
    specialty,
    hasBio,
  }
}

export { BADGE_LABELS }
