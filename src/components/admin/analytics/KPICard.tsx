'use client'

import { cn } from '@/lib/utils'

interface KPICardProps {
  title: string
  value: string | number
  delta?: number | null
  icon?: React.ReactNode
  className?: string
}

export function KPICard({ title, value, delta, icon, className }: KPICardProps) {
  return (
    <div className={cn('rounded-2xl border bg-white p-4', className)}>
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-text-muted">{title}</p>
        {icon && <div className="text-text-muted">{icon}</div>}
      </div>
      <p className="mt-1 text-2xl font-bold">{value}</p>
      {delta != null && (
        <p
          className={cn(
            'mt-0.5 text-xs font-medium',
            delta > 0 ? 'text-emerald-600' : delta < 0 ? 'text-red-500' : 'text-text-muted'
          )}
        >
          {delta > 0 ? '+' : ''}
          {delta.toFixed(1)}%
        </p>
      )}
    </div>
  )
}
