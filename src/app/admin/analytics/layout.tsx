'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { PageHeader } from '@/components/layout/PageHeader'

// Short (canonical) hrefs — the admin host shows /analytics/* and the middleware
// internally rewrites to /admin/analytics/*. Linking the short form gives a soft
// client-side nav (no canonical-redirect hop). usePathname() returns the short
// path, so the startsWith active-check below still matches.
const tabs = [
  { href: '/analytics', label: 'Обзор' },
  { href: '/analytics/users', label: 'Пользователи' },
  { href: '/analytics/bookings', label: 'Записи' },
  { href: '/analytics/masters', label: 'Мастера' },
  { href: '/analytics/funnel', label: 'Воронка' },
  { href: '/analytics/services', label: 'Услуги' },
  { href: '/analytics/revenue', label: 'Выручка' },
  { href: '/analytics/clients', label: 'Клиенты' },
  { href: '/analytics/notifications', label: 'Уведомления' },
  { href: '/analytics/geographic', label: 'География' },
  { href: '/analytics/search', label: 'Поиск' },
  { href: '/analytics/support', label: 'Поддержка' },
  { href: '/analytics/trust-safety', label: 'Безопасность' },
]

export default function AnalyticsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()

  return (
    <div>
      <div className="sticky top-0 z-10 bg-surface-base/95 backdrop-blur pb-3 -mx-4 px-4 md:mx-0 md:px-0 mb-3">
        <PageHeader title="Аналитика" className="mb-0" />
        <nav className="mt-3 flex gap-1 overflow-x-auto scrollbar-none rounded-xl bg-surface-tinted p-1">
          {tabs.map((tab) => {
            const active = tab.href === '/analytics'
              ? pathname === tab.href
              : pathname.startsWith(tab.href)
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={cn(
                  'whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition-all',
                  active
                    ? 'bg-surface-base text-foreground shadow-sm'
                    : 'text-text-muted hover:text-foreground'
                )}
              >
                {tab.label}
              </Link>
            )
          })}
        </nav>
      </div>
      {children}
    </div>
  )
}
