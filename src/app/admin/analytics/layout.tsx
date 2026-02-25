'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'

const tabs = [
  { href: '/admin/analytics', label: 'Обзор' },
  { href: '/admin/analytics/users', label: 'Пользователи' },
  { href: '/admin/analytics/bookings', label: 'Записи' },
  { href: '/admin/analytics/masters', label: 'Мастера' },
  { href: '/admin/analytics/funnel', label: 'Воронка' },
  { href: '/admin/analytics/services', label: 'Услуги' },
]

export default function AnalyticsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-xl font-bold">Аналитика</h1>
        <nav className="mt-3 flex gap-1 overflow-x-auto rounded-xl bg-muted p-1">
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
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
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
