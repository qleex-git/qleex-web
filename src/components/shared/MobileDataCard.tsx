'use client'

import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Badge, type badgeVariants } from '@/components/ui/badge'
import { Button, type buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import type { LucideIcon } from 'lucide-react'
import type { VariantProps } from 'class-variance-authority'

type BadgeVariant = NonNullable<VariantProps<typeof badgeVariants>['variant']>
type ButtonVariant = NonNullable<VariantProps<typeof buttonVariants>['variant']>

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
  /** Optional trailing control (e.g. a ⋮ moderation menu) rendered in the actions row. */
  menu?: ReactNode
  onClick?: () => void
  className?: string
}

/**
 * Card layout for mobile table rows. Render primitive only —
 * does NOT own domain semantics, navigation, or data fetching.
 */
export function MobileDataCard({
  title,
  subtitle,
  status,
  metadata,
  actions,
  menu,
  onClick,
  className,
}: MobileDataCardProps) {
  const isClickable = !!onClick
  const Tag = isClickable ? 'button' : 'div'

  return (
    <Card
      asChild
      variant="flat"
      padding="sm"
      className={cn(
        'w-full space-y-2 text-left',
        isClickable && 'cursor-pointer hover:bg-surface-tinted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        className,
      )}
    >
    <Tag
      onClick={isClickable ? onClick : undefined}
      tabIndex={isClickable ? 0 : undefined}
      role={isClickable ? 'button' : undefined}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="font-medium text-sm leading-tight truncate">{title}</span>
        {status && (
          <Badge variant={status.variant} className="shrink-0 text-2xs">
            {status.label}
          </Badge>
        )}
      </div>

      {subtitle && (
        <p className="text-xs text-text-muted truncate">{subtitle}</p>
      )}

      {metadata && metadata.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-muted">
          {metadata.map((item) => (
            <span key={item.label} className="flex items-center gap-1">
              {item.icon && <item.icon className="h-3 w-3 shrink-0" />}
              <span className="truncate">{item.label}</span>
            </span>
          ))}
        </div>
      )}

      {((actions && actions.length > 0) || menu) && (
        <div className="flex items-center gap-2 pt-1">
          {actions?.map((action) => (
            <Button
              key={action.label}
              variant={action.variant ?? 'outline'}
              size="sm"
              onClick={(e) => { e.stopPropagation(); action.onClick() }}
              className="min-h-[var(--tap)]"
            >
              {action.icon && <action.icon className="h-3.5 w-3.5 mr-1" />}
              {action.label}
            </Button>
          ))}
          {menu && <div className="ml-auto">{menu}</div>}
        </div>
      )}
    </Tag>
    </Card>
  )
}
