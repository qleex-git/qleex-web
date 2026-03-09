'use client'

import { Bell, CalendarDays, Heart, Search, User } from 'lucide-react'
import { useAuthStore } from '@/stores/auth'
import { BottomNavShell, type NavItem } from '@/components/shared/BottomNavShell'
import { useUnreadCount } from '@/hooks/useNotifications'

function isActive(pathname: string, href: string) {
  return pathname.startsWith(href)
}

export function BottomNav() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const { data: unread } = useUnreadCount(isAuthenticated)

  const navItems: NavItem[] = [
    { href: '/masters', icon: Search, label: 'Мастера' },
    { href: '/bookings', icon: CalendarDays, label: 'Записи' },
    { href: '/favorites', icon: Heart, label: 'Избранное' },
    { href: '/notifications', icon: Bell, label: 'Уведомления', badge: unread ?? 0 },
    { href: '/profile', icon: User, label: 'Профиль' },
  ]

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
