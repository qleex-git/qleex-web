'use client'

import { CheckCircle2, AlertCircle, Clock, EyeOff } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { ArrivalReadiness } from '@/lib/location/types'

interface ArrivalReadinessBadgeProps {
  state: ArrivalReadiness
  compact?: boolean
  className?: string
}

/**
 * Five-state badge for the "can a client actually arrive here?" question.
 * 2GIS-flavoured entrance-readiness signal, displayed on master profile,
 * salon edit, booking detail (for the client + master), and admin
 * quality dashboard.
 *
 * Copy is Russian-market phrasing. Icons are from lucide to stay in-kit
 * with the rest of the app (no emoji so screen readers don't read
 * "яркий кружок").
 */
export function ArrivalReadinessBadge({ state, compact = false, className }: ArrivalReadinessBadgeProps) {
  const config = CONFIG[state]
  const Icon = config.icon

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border font-medium',
        config.classes,
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-[12px]',
        className,
      )}
      role="status"
      aria-label={`Готовность: ${config.label}`}
    >
      <Icon size={compact ? 11 : 13} className="shrink-0" aria-hidden="true" />
      {config.label}
    </span>
  )
}

const CONFIG: Record<
  ArrivalReadiness,
  {
    label: string
    icon: typeof CheckCircle2
    classes: string
  }
> = {
  READY: {
    label: 'Готов к визиту',
    icon: CheckCircle2,
    classes: 'border-state-success/30 bg-state-success/10 text-state-success',
  },
  NEEDS_DETAILS: {
    label: 'Добавьте подъезд / этаж',
    icon: AlertCircle,
    classes: 'border-state-warning/30 bg-state-warning/10 text-state-warning',
  },
  LOW_CONFIDENCE: {
    label: 'Уточните адрес',
    icon: AlertCircle,
    classes: 'border-state-warning/30 bg-state-warning/10 text-state-warning',
  },
  STALE: {
    label: 'Давно не обновлялся',
    icon: Clock,
    classes: 'border-border-rest bg-surface-tinted text-text-muted',
  },
  PRIVACY_HIDDEN: {
    label: 'Адрес после подтверждения',
    icon: EyeOff,
    classes: 'border-border-rest bg-surface-tinted text-text-muted',
  },
}
