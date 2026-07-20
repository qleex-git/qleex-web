'use client'

import { Badge } from '@/components/ui/badge'
import type { TicketStatus } from '@/types/api'

const CONFIG: Record<TicketStatus, { label: string; className: string }> = {
  // state-* tokens flip in dark (yellow/blue/green-700 stayed fixed dark ink on
  // the dark card → 2.2–2.9:1, illegible). Same /10 tint feel, but AA in both.
  OPEN: { label: 'Открыт', className: 'bg-state-warning/10 text-state-warning border-transparent' },
  IN_PROGRESS: { label: 'В работе', className: 'bg-state-info/10 text-state-info border-transparent' },
  RESOLVED: { label: 'Решён', className: 'bg-state-success/10 text-state-success border-transparent' },
  CLOSED: { label: 'Закрыт', className: 'bg-surface-tinted text-text-muted border-muted' },
}

export function TicketStatusBadge({ status }: { status: TicketStatus }) {
  const { label, className } = CONFIG[status]
  return (
    <Badge variant="outline" className={className}>
      {label}
    </Badge>
  )
}
