'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { MoreHorizontal } from 'lucide-react'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { cn } from '@/lib/utils'

import { NotificationBadge } from '@/components/shared/NotificationBadge'

export interface NavItem {
  href: string
  icon: React.ElementType
  label: string
  badge?: number
}

/** Optional labelled grouping for the "Ещё" sheet. When provided it replaces the flat `moreItems`. */
export interface MoreSection { label: string; items: NavItem[] }

interface BottomNavShellProps {
  items: NavItem[]
  moreItems?: NavItem[]
  moreSections?: MoreSection[]
  moreExtra?: React.ReactNode | ((close: () => void) => React.ReactNode)
  moreBadge?: number
  ariaLabel: string
  isActive: (pathname: string, href: string) => boolean
  resolveHref?: (href: string) => string
  onInterceptClick?: (href: string, e: React.MouseEvent) => void
}

export function BottomNavShell({
  items,
  moreItems,
  moreSections,
  moreExtra,
  moreBadge,
  ariaLabel,
  isActive,
  resolveHref,
  onInterceptClick,
}: BottomNavShellProps) {
  const pathname = usePathname()
  const [moreOpen, setMoreOpen] = useState(false)

  // Grouped sections take precedence; otherwise fall back to the flat list.
  const flatMore = moreSections ? moreSections.flatMap((s) => s.items) : (moreItems ?? [])
  const hasMore = flatMore.length > 0
  const moreActive = hasMore && flatMore.some((item) => isActive(pathname, item.href))

  return (
    <>
      <div className="h-[calc(var(--bottom-nav-h)+var(--sai-bottom))] pointer-events-none md:hidden" />
      <nav
        className="fixed bottom-0 left-0 right-0 z-50 border-t bg-surface-base/95 backdrop-blur supports-[backdrop-filter]:bg-surface-base/80 h-[calc(var(--bottom-nav-h)+var(--sai-bottom))] pb-[var(--sai-bottom)] pointer-events-auto md:hidden"
        aria-label={ariaLabel}
      >
        <div className="flex h-full items-center justify-around px-2">
          {items.map(({ href, icon: Icon, label, badge }) => {
            const active = isActive(pathname, href)
            const resolvedHref = resolveHref ? resolveHref(href) : href
            return (
              <Link
                key={href}
                href={resolvedHref}
                onClick={onInterceptClick ? (e) => onInterceptClick(href, e) : undefined}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl transition-colors min-w-0',
                  // Non-colour active cue (WCAG 1.4.1): filled pill + heavier icon
                  // stroke, not hue alone. Inactive uses a readable text token
                  // (text-muted = --muted ≈ oklch 0.96 = near-white, unreadable).
                  active ? 'text-primary bg-surface-tinted' : 'text-text-secondary'
                )}
              >
                <div className="relative">
                  <Icon size={20} strokeWidth={active ? 2.5 : 1.8} />
                  {badge != null && badge > 0 && <NotificationBadge count={badge} />}
                </div>
                <span className="text-xs font-medium truncate">{label}</span>
              </Link>
            )
          })}

          {hasMore && (
            <button
              onClick={() => setMoreOpen(true)}
              aria-label="Дополнительные разделы"
              aria-current={moreActive ? 'page' : undefined}
              className={cn(
                'flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl transition-colors min-w-0',
                moreActive ? 'text-primary bg-surface-tinted' : 'text-text-secondary'
              )}
            >
              <div className="relative">
                <MoreHorizontal size={20} strokeWidth={moreActive ? 2.5 : 1.8} />
                {moreBadge != null && moreBadge > 0 && <NotificationBadge count={moreBadge} />}
              </div>
              <span className="text-xs font-medium">Ещё</span>
            </button>
          )}
        </div>
      </nav>

      {hasMore && (
        <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
          <SheetContent side="bottom" className="rounded-t-3xl">
            <SheetHeader>
              <SheetTitle>Ещё</SheetTitle>
            </SheetHeader>
            <div className="space-y-1 py-2">
              {(moreSections ?? [{ label: '', items: moreItems ?? [] }]).map((section) => (
                <div key={section.label || '_'} className="space-y-1">
                  {section.label && (
                    <p className="px-3 pt-2 pb-0.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/70">
                      {section.label}
                    </p>
                  )}
                  {section.items.map(({ href, icon: Icon, label }) => {
                    const active = isActive(pathname, href)
                    return (
                      <Link
                        key={href}
                        href={href}
                        onClick={() => setMoreOpen(false)}
                        className={cn(
                          'flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-colors',
                          active
                            ? 'bg-surface-tinted text-primary'
                            : 'text-foreground hover:bg-surface-tinted'
                        )}
                      >
                        <Icon size={18} />
                        {label}
                      </Link>
                    )
                  })}
                </div>
              ))}
              {typeof moreExtra === 'function' ? moreExtra(() => setMoreOpen(false)) : moreExtra}
            </div>
          </SheetContent>
        </Sheet>
      )}
    </>
  )
}
