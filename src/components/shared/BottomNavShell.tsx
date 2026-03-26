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

interface BottomNavShellProps {
  items: NavItem[]
  moreItems?: NavItem[]
  moreExtra?: React.ReactNode
  moreBadge?: number
  ariaLabel: string
  isActive: (pathname: string, href: string) => boolean
  resolveHref?: (href: string) => string
}

export function BottomNavShell({
  items,
  moreItems,
  moreExtra,
  moreBadge,
  ariaLabel,
  isActive,
  resolveHref,
}: BottomNavShellProps) {
  const pathname = usePathname()
  const [moreOpen, setMoreOpen] = useState(false)

  const hasMore = moreItems && moreItems.length > 0
  const moreActive = hasMore && moreItems.some((item) => isActive(pathname, item.href))

  return (
    <>
      <div className="h-[calc(var(--bottom-nav-h)+var(--sai-bottom))] pointer-events-none md:hidden" />
      <nav
        className="fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-popover/95 backdrop-blur supports-[backdrop-filter]:bg-popover/80 h-[calc(var(--bottom-nav-h)+var(--sai-bottom))] pb-[var(--sai-bottom)] pointer-events-auto md:hidden"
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
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl transition-colors duration-[--duration-micro] min-w-0',
                  active ? 'text-primary' : 'text-muted-foreground'
                )}
              >
                <div className="relative">
                  <Icon size={20} strokeWidth={active ? 2.5 : 1.8} />
                  {badge != null && badge > 0 && <NotificationBadge count={badge} />}
                </div>
                <span className="text-[10px] font-medium truncate">{label}</span>
              </Link>
            )
          })}

          {hasMore && (
            <button
              onClick={() => setMoreOpen(true)}
              aria-label="Дополнительные разделы"
              aria-current={moreActive ? 'page' : undefined}
              className={cn(
                'flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl transition-colors duration-[--duration-micro] min-w-0',
                moreActive ? 'text-primary' : 'text-muted-foreground'
              )}
            >
              <div className="relative">
                <MoreHorizontal size={20} strokeWidth={moreActive ? 2.5 : 1.8} />
                {moreBadge != null && moreBadge > 0 && <NotificationBadge count={moreBadge} />}
              </div>
              <span className="text-[10px] font-medium">Ещё</span>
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
              {moreItems.map(({ href, icon: Icon, label }) => {
                const active = isActive(pathname, href)
                return (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setMoreOpen(false)}
                    className={cn(
                      'flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-colors duration-[--duration-micro]',
                      active
                        ? 'bg-primary/10 text-primary'
                        : 'text-foreground hover:bg-muted'
                    )}
                  >
                    <Icon size={18} />
                    {label}
                  </Link>
                )
              })}
              {moreExtra}
            </div>
          </SheetContent>
        </Sheet>
      )}
    </>
  )
}
