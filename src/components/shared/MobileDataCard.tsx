'use client'

import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { LucideIcon } from 'lucide-react'

type BadgeVariant = 'default' | 'secondary' | 'destructive' | 'outline'
type ButtonVariant = 'default' | 'secondary' | 'destructive' | 'outline' | 'ghost'

interface MetadataItem {
  icon?: LucideIcon
  label: string
}

interface ActionItem {
  label: string
  onClick: () => void
  variant?: ButtonVariant
  icon?: LucideIcon
}

interface MobileDataCardProps {
  title: string
  subtitle?: string
  status?: { label: string; variant: BadgeVariant }
  metadata?: MetadataItem[]
  actions?: ActionItem[]
  onClick?: () => void
  className?: string
}

export function MobileDataCard({
  title,
  subtitle,
  status,
  metadata,
  actions,
  onClick,
  className,
}: MobileDataCardProps) {
  const isClickable = !!onClick
  const Tag = isClickable ? 'button' : 'div'

  return (
    <Tag
      className={cn(
        'w-full rounded-2xl border bg-card p-4 space-y-2 text-left',
        isClickable && 'cursor-pointer hover:bg-muted/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        className,
      )}
      onClick={isClickable ? onClick : undefined}
      tabIndex={isClickable ? 0 : undefined}
      role={isClickable ? 'button' : undefined}
    >
      {/* Row 1: Title + Status */}
      <div className="flex items-start justify-between gap-2">
        <span className="font-medium text-sm leading-tight truncate">{title}</span>
        {status && (
          <Badge variant={status.variant} className="shrink-0 text-[10px]">
            {status.label}
          </Badge>
        )}
      </div>

      {/* Row 2: Subtitle */}
      {subtitle && (
        <p className="text-xs text-muted-foreground truncate">{subtitle}</p>
      )}

      {/* Row 3: Metadata */}
      {metadata && metadata.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {metadata.map((item, i) => (
            <span key={i} className="flex items-center gap-1">
              {item.icon && <item.icon className="h-3 w-3 shrink-0" />}
              <span className="truncate">{item.label}</span>
            </span>
          ))}
        </div>
      )}

      {/* Row 4: Actions */}
      {actions && actions.length > 0 && (
        <div
          className="flex items-center gap-2 pt-1"
          onClick={(e) => e.stopPropagation()}
        >
          {actions.map((action, i) => (
            <Button
              key={i}
              variant={action.variant ?? 'outline'}
              size="sm"
              onClick={action.onClick}
              className="min-h-[var(--tap)]"
            >
              {action.icon && <action.icon className="h-3.5 w-3.5 mr-1" />}
              {action.label}
            </Button>
          ))}
        </div>
      )}
    </Tag>
  )
}
