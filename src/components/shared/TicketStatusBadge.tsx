'use client'

import { Badge } from '@/components/ui/badge'
import type { TicketStatus } from '@/types/api'

const CONFIG: Record<TicketStatus, { label: string; className: string }> = {
  OPEN: { label: 'Открыт', className: 'bg-yellow-500/10 text-yellow-700 border-yellow-500/20' },
  IN_PROGRESS: { label: 'В работе', className: 'bg-blue-500/10 text-blue-700 border-blue-500/20' },
  RESOLVED: { label: 'Решён', className: 'bg-green-500/10 text-green-700 border-green-500/20' },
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
