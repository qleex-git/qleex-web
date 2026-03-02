'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  LayoutDashboard,
  CalendarDays,
  User,
  Briefcase,
  MoreHorizontal,
  Clock,
  ImageIcon,
  Crown,
  Building2,
} from 'lucide-react'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { cn } from '@/lib/utils'

const primaryTabs = [
  { href: '/master/dashboard', icon: LayoutDashboard, label: 'Дашборд' },
  { href: '/master/bookings', icon: CalendarDays, label: 'Записи' },
  { href: '/master/profile', icon: User, label: 'Профиль' },
  { href: '/master/services', icon: Briefcase, label: 'Услуги' },
]

const moreItems = [
  { href: '/master/schedule', icon: Clock, label: 'Расписание' },
  { href: '/master/portfolio', icon: ImageIcon, label: 'Портфолио' },
  { href: '/master/subscription', icon: Crown, label: 'Подписка' },
  { href: '/master/salon', icon: Building2, label: 'Салон' },
]

function isActive(pathname: string, href: string) {
  return pathname === href || (href !== '/master/dashboard' && pathname.startsWith(href))
}

export function MasterBottomNav() {
  const pathname = usePathname()
  const [moreOpen, setMoreOpen] = useState(false)

  const moreActive = moreItems.some((item) => isActive(pathname, item.href))

  return (
    <>
      <div className="h-[calc(var(--bottom-nav-h)+var(--sai-bottom))] md:hidden" />
      <nav
        className="fixed bottom-0 left-0 right-0 z-50 border-t bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 h-14 pb-[var(--sai-bottom)] md:hidden"
        aria-label="Кабинет мастера"
      >
        <div className="flex h-full items-center justify-around px-2">
          {primaryTabs.map(({ href, icon: Icon, label }) => {
            const active = isActive(pathname, href)
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl transition-colors min-w-0',
                  active
                    ? 'text-primary'
                    : 'text-muted-foreground'
                )}
              >
                <Icon size={20} strokeWidth={active ? 2.5 : 1.8} />
                <span className="text-[10px] font-medium truncate">{label}</span>
              </Link>
            )
          })}

          <button
            onClick={() => setMoreOpen(true)}
            aria-current={moreActive ? 'page' : undefined}
            className={cn(
              'flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl transition-colors min-w-0',
              moreActive
                ? 'text-primary'
                : 'text-muted-foreground'
            )}
          >
            <MoreHorizontal size={20} strokeWidth={moreActive ? 2.5 : 1.8} />
            <span className="text-[10px] font-medium">Ещё</span>
          </button>
        </div>
      </nav>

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
                    'flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-colors',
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
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}
