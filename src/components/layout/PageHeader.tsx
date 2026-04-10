'use client'

import { cn } from '@/lib/utils'
import { ArrowLeft, ChevronRight } from 'lucide-react'
import Link from 'next/link'

interface BreadcrumbItem {
  label: string
  href?: string
}

interface PageHeaderProps {
  title: string
  description?: string
  actions?: React.ReactNode
  backHref?: string
  breadcrumbs?: BreadcrumbItem[]
  density?: 'spacious' | 'comfortable' | 'compact'
  className?: string
}

export function PageHeader({
  title,
  description,
  actions,
  backHref,
  breadcrumbs,
  density = 'comfortable',
  className,
}: PageHeaderProps) {
  return (
    <div className={cn('mb-4 space-y-1 md:mb-6', className)}>
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav aria-label="Breadcrumb" className="hidden md:block mb-2">
          <ol className="flex items-center gap-1.5 text-xs text-text-muted">
            {breadcrumbs.map((crumb, i) => (
              <li key={crumb.href ?? crumb.label} className="flex items-center gap-1.5">
                {i > 0 && <ChevronRight className="h-3 w-3 shrink-0" aria-hidden />}
                {crumb.href && i < breadcrumbs.length - 1 ? (
                  <Link href={crumb.href} className="hover:text-foreground transition-colors">
                    {crumb.label}
                  </Link>
                ) : (
                  <span aria-current={i === breadcrumbs.length - 1 ? 'page' : undefined}>
                    {crumb.label}
                  </span>
                )}
              </li>
            ))}
          </ol>
        </nav>
      )}

      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3 min-w-0">
          {backHref && (
            <Link
              href={backHref}
              className="shrink-0 flex items-center justify-center size-11 rounded-lg hover:bg-surface-tinted transition-colors md:hidden"
              aria-label="Назад"
            >
              <ArrowLeft className="h-5 w-5" />
            </Link>
          )}
          <div className="min-w-0">
            <h1 className={cn(
              'text-xl font-bold tracking-tight truncate',
              density !== 'compact' && 'font-display',
            )}>{title}</h1>
            {description && (
              <p className="text-sm text-text-secondary mt-0.5">{description}</p>
            )}
          </div>
        </div>

        {actions && (
          <div className="flex items-center gap-2 shrink-0">
            {actions}
          </div>
        )}
      </div>
    </div>
  )
}
