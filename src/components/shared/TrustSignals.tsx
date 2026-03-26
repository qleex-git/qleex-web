'use client'

import { ShieldCheck, CheckCircle2, Calendar } from 'lucide-react'
import type { MasterTrust } from '@/types/api'

function formatMemberSince(iso: string): string {
  const date = new Date(iso)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffMonths = Math.floor(diffMs / (1000 * 60 * 60 * 24 * 30.44))

  if (diffMonths < 1) return 'Недавно на платформе'
  if (diffMonths < 12) return `На платформе ${diffMonths} мес`

  const month = date.toLocaleDateString('ru-RU', { month: 'long' })
  const year = date.getFullYear()
  return `С ${month} ${year}`
}

export { formatMemberSince }

interface TrustSignalsProps {
  trust: MasterTrust
  compact?: boolean
}

export function TrustSignals({ trust, compact = false }: TrustSignalsProps) {
  const chips: Array<{ key: string; icon: typeof ShieldCheck; label: string }> = []

  if (trust.hasVerifiedPhone) {
    chips.push({
      key: 'phone_verified',
      icon: ShieldCheck,
      label: 'Телефон подтверждён',
    })
  }

  if (trust.completedBookings > 0) {
    chips.push({
      key: 'completed',
      icon: CheckCircle2,
      label: `${trust.completedBookings} завершённых визитов`,
    })
  }

  chips.push({
    key: 'member_since',
    icon: Calendar,
    label: formatMemberSince(trust.memberSince),
  })

  const visible = chips.slice(0, 3)

  if (visible.length === 0) return null

  return (
    <div data-testid="trust-signals" className="flex flex-wrap gap-1.5">
      {visible.map(({ key, icon: Icon, label }) => (
        <span
          key={key}
          data-testid={`trust-${key}`}
          className="inline-flex items-center gap-1 text-xs text-muted-foreground bg-secondary/50 rounded-lg px-2 py-1"
        >
          <Icon size={12} className="shrink-0" />
          {!compact && <span>{label}</span>}
        </span>
      ))}
    </div>
  )
}
