'use client'

import { usePathname } from 'next/navigation'
import { CalendarDays, Search, User } from 'lucide-react'
import { useAuthStore } from '@/stores/auth'
import { BottomNavShell, type NavItem } from '@/components/shared/BottomNavShell'

const navItems: NavItem[] = [
  { href: '/masters', icon: Search, label: 'Мастера' },
  { href: '/bookings', icon: CalendarDays, label: 'Записи' },
  { href: '/profile', icon: User, label: 'Профиль' },
]

function isActive(pathname: string, href: string) {
  return pathname.startsWith(href)
}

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
    <BottomNavShell
      items={navItems}
      ariaLabel="Навигация"
      isActive={isActive}
      resolveHref={(href) =>
        isAuthenticated || href === '/masters' ? href : '/auth'
      }
    />
  )
}
