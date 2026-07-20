import { cn } from '@/lib/utils'
import { Card } from '@/components/ui/card'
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
    <Card variant="flat" className={cn('gap-0 p-5', className)}>
      {title && (
        <div className="mb-3">
          <h3 className="text-sm font-semibold text-text-muted">{title}</h3>
          {subtitle && <p className="text-xs text-text-muted mt-0.5">{subtitle}</p>}
        </div>
      )}
      {children}
    </Card>
  )
}
