'use client'

import { cn } from '@/lib/utils'
import { Card } from '@/components/ui/card'

interface KPICardProps {
  title: string
  value: string | number
  delta?: number | null
  icon?: React.ReactNode
  className?: string
  /** Suffix after the delta number. Default '%' (relative change); pass ' пп' for percentage-points. */
  deltaUnit?: string
  /** Cost metrics: an increase is bad → colour an UP delta red and a DOWN delta green. Default false. */
  invertColor?: boolean
}

export function KPICard({ title, value, delta, icon, className, deltaUnit = '%', invertColor = false }: KPICardProps) {
  const good = invertColor ? (delta != null && delta < 0) : (delta != null && delta > 0)
  const bad = invertColor ? (delta != null && delta > 0) : (delta != null && delta < 0)
  return (
    <Card variant="flat" className={cn('gap-0 p-4', className)}>
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-text-muted">{title}</p>
        {icon && <div className="text-text-muted">{icon}</div>}
      </div>
      <p className="mt-1 text-2xl font-bold">{value}</p>
      {delta != null && (
        <p
          className={cn(
            'mt-0.5 text-xs font-medium',
            good ? 'text-state-success' : bad ? 'text-state-error' : 'text-text-muted'
          )}
        >
          {delta > 0 ? '+' : ''}
          {delta.toFixed(1)}{deltaUnit}
        </p>
      )}
    </Card>
  )
}
