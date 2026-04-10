'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { PageHeader } from '@/components/layout/PageHeader'

const tabs = [
  { href: '/admin/analytics', label: 'Обзор' },
  { href: '/admin/analytics/users', label: 'Пользователи' },
  { href: '/admin/analytics/bookings', label: 'Записи' },
  { href: '/admin/analytics/masters', label: 'Мастера' },
  { href: '/admin/analytics/funnel', label: 'Воронка' },
  { href: '/admin/analytics/services', label: 'Услуги' },
  { href: '/admin/analytics/revenue', label: 'Выручка' },
  { href: '/admin/analytics/clients', label: 'Клиенты' },
  { href: '/admin/analytics/notifications', label: 'Уведомления' },
  { href: '/admin/analytics/geographic', label: 'География' },
  { href: '/admin/analytics/subscriptions', label: 'Подписки' },
  { href: '/admin/analytics/search', label: 'Поиск' },
]

export default function AnalyticsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()

  return (
    <div>
      <div className="sticky top-0 z-10 bg-surface-base/95 backdrop-blur pb-3 -mx-4 px-4 md:mx-0 md:px-0 mb-3">
        <PageHeader title="Аналитика" className="mb-0" />
        <nav className="mt-3 flex gap-1 overflow-x-auto scrollbar-none rounded-xl bg-surface-tinted p-1">
          {tabs.map((tab) => {
            const active = tab.href === '/admin/analytics'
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
                    : 'text-text-text-muted hover:text-foreground'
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
