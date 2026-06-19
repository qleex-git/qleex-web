'use client'

import { useCallback } from 'react'
import { Bell, CalendarDays, Heart, MessageSquare, Search, User } from 'lucide-react'
import { useAuthStore } from '@/stores/auth'
import { useAuthSheetStore } from '@/stores/auth-sheet'
import { BottomNavShell, type NavItem } from '@/components/shared/BottomNavShell'
import { useUnreadCount } from '@/hooks/useNotifications'
import { useChatUnreadTotal } from '@/hooks/useChatInbox'

const PUBLIC_HREFS = new Set(['/masters'])

function isActive(pathname: string, href: string) {
  return pathname.startsWith(href)
}

export function BottomNav() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const openAuth = useAuthSheetStore((s) => s.openAuth)
  const { data: unread } = useUnreadCount(isAuthenticated)
  const { data: chatUnread } = useChatUnreadTotal(isAuthenticated)

  const handleInterceptClick = useCallback(
    (href: string, e: React.MouseEvent) => {
      if (!isAuthenticated && !PUBLIC_HREFS.has(href)) {
        e.preventDefault()
        openAuth()
      }
    },
    [isAuthenticated, openAuth],
  )

  const navItems: NavItem[] = [
    { href: '/masters', icon: Search, label: 'Мастера' },
    { href: '/bookings', icon: CalendarDays, label: 'Записи' },
    { href: '/chats', icon: MessageSquare, label: 'Чаты', badge: chatUnread ?? 0 },
    { href: '/favorites', icon: Heart, label: 'Избранное' },
    { href: '/notifications', icon: Bell, label: 'Уведомления', badge: unread ?? 0 },
    { href: '/profile', icon: User, label: 'Профиль' },
  ]

  return (
    <BottomNavShell
      items={navItems}
      ariaLabel="Навигация"
      isActive={isActive}
      onInterceptClick={handleInterceptClick}
    />
  )
}
