import { cn } from '@/lib/utils'
import type { ReactNode } from 'react'

interface AnalyticsCardProps {
  title?: string
  subtitle?: string
  children: ReactNode
  className?: string
}

/**
 * Analytics section module — repeated KPI/chart/table container.
 * Standard spacing, heading hierarchy, responsive density.
 *
 * Use for individual analytics sections inside page layouts.
 * DataSurface = page-level responsive shell.
 * AnalyticsCard = individual module inside those shells.
 */
export function AnalyticsCard({ title, subtitle, children, className }: AnalyticsCardProps) {
  return (
    <div className={cn('rounded-2xl border bg-card p-5', className)}>
      {title && (
        <div className="mb-3">
          <h3 className="text-sm font-semibold text-muted-foreground">{title}</h3>
          {subtitle && <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>}
        </div>
      )}
      {children}
    </div>
  )
}
