'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { CalendarDays, Search, User } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'

const navItems = [
  { href: '/masters', icon: Search, label: 'Мастера' },
  { href: '/bookings', icon: CalendarDays, label: 'Записи' },
  { href: '/profile', icon: User, label: 'Профиль' },
]

export function BottomNav() {
  const pathname = usePathname()
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)

  // Не показываем на служебных панелях и авторизации
  if (
    pathname.startsWith('/auth') ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/support') ||
    pathname.startsWith('/master/')
  ) return null

  return (
    <>
      <div className="h-[calc(var(--bottom-nav-h)+var(--sai-bottom))]" />
      <nav className="fixed bottom-0 left-0 right-0 z-50 border-t bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 h-14 pb-[var(--sai-bottom)]">
        <div className="mx-auto flex h-full max-w-lg items-center justify-around px-4">
          {navItems.map(({ href, icon: Icon, label }) => {
            const active = pathname.startsWith(href)
            return (
              <Link
                key={href}
                href={isAuthenticated || href === '/masters' ? href : '/auth'}
                className={cn(
                  'flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl transition-colors',
                  active
                    ? 'text-primary'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <Icon size={22} strokeWidth={active ? 2.5 : 1.8} />
                <span className="text-[10px] font-medium">{label}</span>
              </Link>
            )
          })}
        </div>
      </nav>
    </>
  )
}
