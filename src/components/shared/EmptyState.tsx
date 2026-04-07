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
        'flex flex-col items-center text-center',
        size === 'default' ? 'py-12' : 'py-6',
        className,
      )}
    >
      <div className={cn(
        'flex items-center justify-center rounded-2xl bg-surface-tinted',
        size === 'default' ? 'h-12 w-12' : 'h-10 w-10',
      )}>
        {icon}
      </div>

      <p className={cn(
        'font-display font-semibold mt-3',
        size === 'default' ? 'text-base' : 'text-sm',
      )}>
        {title}
      </p>

      {description && (
        <p className={cn(
          'text-text-secondary mt-1 max-w-xs',
          size === 'default' ? 'text-sm' : 'text-xs',
        )}>
          {description}
        </p>
      )}

      {(primaryAction || secondaryAction) && (
        <div className="flex gap-2 mt-4">
          {primaryAction && renderAction(primaryAction, 'dark')}
          {secondaryAction && renderAction(secondaryAction, 'ghost')}
        </div>
      )}
    </div>
  )
}
