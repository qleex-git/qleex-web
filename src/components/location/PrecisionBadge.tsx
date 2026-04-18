import { cn } from '@/lib/utils'
import { describePrecision } from '@/lib/location/precision'
import type { PrecisionLevel } from '@/lib/location/types'
import { MapPin, Shield, Navigation } from 'lucide-react'

interface PrecisionBadgeProps {
  level: PrecisionLevel
  className?: string
  /** Hide icon for very tight layouts (e.g., dense list rows). */
  iconOnly?: boolean
  compact?: boolean
}

const STYLES: Record<PrecisionLevel, string> = {
  EXACT: 'bg-state-success/10 text-state-success',
  GENERALIZED: 'bg-surface-gold text-text-gold',
  AREA: 'bg-surface-tinted text-text-muted',
  NONE: 'bg-surface-tinted text-text-muted',
}

const ICONS: Record<PrecisionLevel, React.ComponentType<{ size?: number; className?: string }>> = {
  EXACT: Navigation,
  GENERALIZED: Shield,
  AREA: MapPin,
  NONE: MapPin,
}

/**
 * Small chip describing how precise a Location's coordinates are. Renders
 * on LocationCard, next to address text in dense lists, and as a legend
 * item next to generalized pins on the catalog map.
 */
export function PrecisionBadge({ level, className, iconOnly, compact }: PrecisionBadgeProps) {
  const Icon = ICONS[level]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full font-medium',
        compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[11px]',
        STYLES[level],
        className,
      )}
      title={describePrecision(level)}
    >
      <Icon size={compact ? 10 : 11} className="shrink-0" />
      {!iconOnly && describePrecision(level)}
    </span>
  )
}
