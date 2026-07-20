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

interface EmptyStateBaseProps {
  /**
   * Optional — `inline` empties (chart/table placeholders) carry no icon chip
   * at all, and some compact callers only need the copy.
   */
  icon?: React.ReactNode
  title: string
  description?: string
  secondaryAction?: EmptyStateAction
  className?: string
  page?: string
  'data-testid'?: string
  /**
   * Full override for the icon-container classes (default computes them from
   * `size`). Escape hatch for callers whose icon chip doesn't fit the
   * default/compact scale (e.g. CityEmptyState's 64px circle).
   */
  iconClassName?: string
  /** Full override for the title element's classes. */
  titleClassName?: string
  /**
   * Element to render the title as. Defaults to `p` — most empty states sit
   * inside a section that already owns the heading, so emitting an `h2` there
   * would inject a phantom level into the document outline. Pass a heading
   * when the empty state IS the page/section body and would otherwise leave a
   * gap in the outline (e.g. a full-page "no data" guard). Styling is
   * unchanged either way; only the tag differs.
   */
  titleAs?: 'p' | 'h2' | 'h3' | 'h4'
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
}

/**
 * A *guaranteed* action row. `React.ReactNode` alone is useless as a required
 * prop: it admits `undefined`, `null` and `boolean`, so `actions={cond && <X/>}`
 * or `actions={maybeUndefined}` typechecks while rendering nothing — the
 * `default`-size contract below silently evaporates. Excluding the empty
 * members forces the caller to prove the row always renders something.
 *
 * A funnel that can legitimately collapse to nothing is not a `default` empty
 * state — demote that call site to `compact`/`inline` (see CatalogEmptyState,
 * which branches on whether it has a funnel at all).
 */
type RequiredActions = Exclude<React.ReactNode, null | undefined | boolean>

/**
 * `default` is the prominent, page-owning empty state — it takes over the whole
 * content area, so it MUST offer the user a way forward. The type enforces it:
 * a `default` empty state has to pass either `primaryAction` (the standard
 * dark/ghost button pair) or `actions` (a fully custom funnel row).
 *
 * `compact` and `inline` are deliberately exempt:
 *   - `inline` — the muted one-liner inside analytics cards, chart bodies and
 *     `DataSurface`'s `emptyState` slot. It is a value placeholder, not a
 *     screen; the surrounding card already owns the controls.
 *   - `compact` — the smaller illustrated variant used for data-accrual states
 *     ("not enough history yet") where no honest next step exists.
 *
 * Do NOT widen this union to silence an error. If a `default` empty state has
 * no honest action, it is not a `default` empty state — demote it to `compact`
 * or `inline`.
 */
type EmptyStateProps = EmptyStateBaseProps & (
  | {
      size?: 'default'
      /** Standard funnel button — required at `default` size. */
      primaryAction: EmptyStateAction
      /**
       * Fully custom action row — takes over from
       * `primaryAction`/`secondaryAction` for callers whose funnel doesn't fit
       * the two-button dark/ghost pattern.
       */
      actions?: React.ReactNode
    }
  | {
      size?: 'default'
      primaryAction?: EmptyStateAction
      /** Custom action row — the `default`-size alternative to `primaryAction`. */
      actions: RequiredActions
    }
  | {
      size: 'compact' | 'inline'
      primaryAction?: EmptyStateAction
      actions?: React.ReactNode
    }
)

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
  titleAs: TitleTag = 'p',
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

  const isInline = size === 'inline'

  return (
    <div
      data-testid={testId}
      className={cn(
        'relative flex flex-col items-center text-center',
        size === 'compact' ? 'py-6' : 'py-12',
        className,
      )}
    >
      {decoration}

      {icon && (
        isInline ? (
          <span className={iconClassName ?? 'mb-2 text-text-muted'}>{icon}</span>
        ) : (
          <div className={iconClassName ?? cn(
            'flex items-center justify-center rounded-2xl bg-surface-tinted',
            size === 'default' ? 'h-12 w-12' : 'h-10 w-10',
          )}>
            {icon}
          </div>
        )
      )}

      <TitleTag className={titleClassName ?? cn(
        isInline
          ? 'text-sm text-text-muted'
          : cn('font-display font-semibold', icon && 'mt-3', size === 'default' ? 'text-base' : 'text-sm'),
      )}>
        {title}
      </TitleTag>

      {description && (
        <p className={descriptionClassName ?? cn(
          'mt-1 max-w-xs',
          isInline ? 'text-xs text-text-muted' : 'text-text-secondary',
          size === 'default' ? 'text-sm' : isInline ? '' : 'text-xs',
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
