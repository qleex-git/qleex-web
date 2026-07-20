'use client'

import { useEffect, useRef } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { track } from '@/lib/analytics'

interface EmptyStateAction {
  label: string
  href?: string
  onClick?: () => void
}

interface EmptyStateProps {
  icon: React.ReactNode
  title: string
  description?: string
  primaryAction?: EmptyStateAction
  secondaryAction?: EmptyStateAction
  size?: 'default' | 'compact'
  className?: string
  page?: string
  'data-testid'?: string
  /**
   * Full override for the icon-container classes (default computes them from
   * `size`). Escape hatch for callers whose icon chip doesn't fit the
   * default/compact scale (e.g. CityEmptyState's 64px circle).
   */
  iconClassName?: string
  /** Full override for the title `<p>` classes. */
  titleClassName?: string
  /** Full override for the description `<p>` classes. */
  descriptionClassName?: string
  /**
   * Decorative content rendered before the icon (e.g. absolutely-positioned
   * ambient glow orbs) — purely presentational, ignored by a11y tree.
   */
  decoration?: React.ReactNode
  /**
   * Extra content rendered between the description and the action row
   * (e.g. CatalogEmptyState's "did you mean" suggestion chips).
   */
  children?: React.ReactNode
  /**
   * Fully custom action row — takes over from `primaryAction`/`secondaryAction`
   * for callers whose funnel doesn't fit the two-button dark/ghost pattern.
   */
  actions?: React.ReactNode
}

export function EmptyState({
  icon,
  title,
  description,
  primaryAction,
  secondaryAction,
  size = 'default',
  className,
  page,
  'data-testid': testId,
  iconClassName,
  titleClassName,
  descriptionClassName,
  decoration,
  children,
  actions,
}: EmptyStateProps) {
  const viewedRef = useRef(false)

  useEffect(() => {
    if (!viewedRef.current && page) {
      viewedRef.current = true
      track('empty_state_viewed', { page })
    }
  }, [page])

  function handleActionClick(label: string, onClick?: () => void) {
    if (page) {
      track('empty_state_cta_clicked', { page, action: label })
    }
    onClick?.()
  }

  function renderAction(action: EmptyStateAction, variant: 'default' | 'dark' | 'ghost') {
    const btn = (
      <Button
        variant={variant}
        className="rounded-xl"
        onClick={action.href ? undefined : () => handleActionClick(action.label, action.onClick)}
      >
        {action.label}
      </Button>
    )

    if (action.href) {
      return (
        <Link href={action.href} onClick={() => handleActionClick(action.label)}>
          {btn}
        </Link>
      )
    }

    return btn
  }

  return (
    <div
      data-testid={testId}
      className={cn(
        'relative flex flex-col items-center text-center',
        size === 'default' ? 'py-12' : 'py-6',
        className,
      )}
    >
      {decoration}

      <div className={iconClassName ?? cn(
        'flex items-center justify-center rounded-2xl bg-surface-tinted',
        size === 'default' ? 'h-12 w-12' : 'h-10 w-10',
      )}>
        {icon}
      </div>

      <p className={titleClassName ?? cn(
        'font-display font-semibold mt-3',
        size === 'default' ? 'text-base' : 'text-sm',
      )}>
        {title}
      </p>

      {description && (
        <p className={descriptionClassName ?? cn(
          'text-text-secondary mt-1 max-w-xs',
          size === 'default' ? 'text-sm' : 'text-xs',
        )}>
          {description}
        </p>
      )}

      {children}

      {actions ?? ((primaryAction || secondaryAction) && (
        <div className="flex gap-2 mt-4">
          {primaryAction && renderAction(primaryAction, 'dark')}
          {secondaryAction && renderAction(secondaryAction, 'ghost')}
        </div>
      ))}
    </div>
  )
}
