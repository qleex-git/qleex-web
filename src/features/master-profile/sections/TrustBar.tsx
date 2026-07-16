'use client'

import { Clock, Users, CalendarDays } from 'lucide-react'
import type { MasterTrust } from '@/types/api'
import { useToday } from '@/hooks/useToday'

/* ── Helpers ──────────────────────────────────────────────────────── */

function getMemberMonths(iso: string, now: Date): number {
  const date = new Date(iso)
  const diffMs = now.getTime() - date.getTime()
  return Math.floor(diffMs / (1000 * 60 * 60 * 24 * 30.44))
}

function formatMemberMonths(months: number): string {
  if (months < 12) return `${months} мес`
  const years = Math.floor(months / 12)
  const rem = months % 12
  return rem > 0 ? `${years} г ${rem} мес` : `${years} г`
}

function formatResponseTime(minutes?: number): string | null {
  if (minutes == null || minutes <= 0) return null
  if (minutes < 60) return `~${Math.round(minutes)} мин`
  const h = Math.floor(minutes / 60)
  return `~${h} ч`
}

/* ── Types ────────────────────────────────────────────────────────── */

interface TrustBarProps {
  readonly trust?: MasterTrust
  readonly avgResponseMinutes?: number
  /** Chat-reply responsiveness (gated ≥5) — preferred over confirm-latency when present. */
  readonly chatResponseMinutes?: number
}

interface InfoCard {
  key: string
  icon: typeof Clock
  value: string
  label: string
}

/* ── Component ────────────────────────────────────────────────────── */

export function TrustBar({ trust, avgResponseMinutes, chatResponseMinutes }: TrustBarProps) {
  const today = useToday()
  if (!trust) return null
  // Defer member-months math to post-hydration so server and client agree.
  if (!today) return null

  const cards: InfoCard[] = []

  const memberMonths = getMemberMonths(trust.memberSince, today)
  const isNew = memberMonths < 1

  if (trust.completedBookings > 0) {
    cards.push({
      key: 'bookings',
      icon: Users,
      value: String(trust.completedBookings),
      label: 'визитов',
    })
  }

  const responseLabel = formatResponseTime(chatResponseMinutes ?? avgResponseMinutes)
  if (responseLabel) {
    cards.push({
      key: 'response',
      icon: Clock,
      value: responseLabel,
      label: 'ответ',
    })
  }

  if (!isNew) {
    cards.push({
      key: 'experience',
      icon: CalendarDays,
      value: formatMemberMonths(memberMonths),
      label: 'на платформе',
    })
  }

  if (cards.length === 0 && !isNew) return null

  return (
    <div className="flex flex-wrap items-stretch gap-2.5">
      {cards.map(({ key, icon: Icon, value, label }) => (
        <div
          key={key}
          className="flex min-w-[100px] flex-1 flex-col items-center gap-1 rounded-2xl bg-surface-tinted px-4 py-3.5"
        >
          <Icon size={16} className="text-primary/70" />
          <span className="text-[16px] font-bold text-foreground">{value}</span>
          <span className="text-[11px] text-text-muted">{label}</span>
        </div>
      ))}
      {isNew && cards.length === 0 && (
        <div className="flex flex-1 items-center justify-center rounded-2xl bg-surface-tinted px-4 py-3.5">
          <span className="text-[13px] italic text-text-placeholder">Недавно на Qleex</span>
        </div>
      )}
    </div>
  )
}
