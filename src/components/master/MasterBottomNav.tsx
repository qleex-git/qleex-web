'use client'

import {
  LayoutDashboard,
  CalendarDays,
  User,
  Briefcase,
  Bell,
  Clock,
  ImageIcon,
  Star,
  Crown,
  Building2,
  TrendingUp,
} from 'lucide-react'
import { BottomNavShell, type NavItem } from '@/components/shared/BottomNavShell'
import { useHostContext } from '@/hooks/useHostContext'
import { toCtxPath } from '@/lib/urls'
import { useUnreadCount } from '@/hooks/useNotifications'

const PRIMARY_SHORT = [
  { shortPath: '/bookings', icon: CalendarDays, label: 'Записи' },
  { shortPath: '/schedule', icon: Clock, label: 'Расписание' },
  { shortPath: '/clients', icon: User, label: 'Клиенты' },
  { shortPath: '/profile', icon: Briefcase, label: 'Профиль' },
]

const MORE_SHORT = [
  { shortPath: '/notifications', icon: Bell, label: 'Уведомления' },
  { shortPath: '/dashboard', icon: LayoutDashboard, label: 'Дашборд' },
  { shortPath: '/services', icon: Briefcase, label: 'Услуги' },
  { shortPath: '/portfolio', icon: ImageIcon, label: 'Портфолио' },
  { shortPath: '/reviews', icon: Star, label: 'Отзывы' },
  { shortPath: '/analytics', icon: TrendingUp, label: 'Аналитика' },
  { shortPath: '/subscription', icon: Crown, label: 'Подписка' },
  { shortPath: '/salon', icon: Building2, label: 'Салон' },
]

function isActive(pathname: string, href: string) {
  return pathname === href || (href !== '/master/dashboard' && href !== '/dashboard' && pathname.startsWith(href))
}

export function MasterBottomNav() {
  const ctx = useHostContext()
  const { data: unread } = useUnreadCount()

  const primaryTabs: NavItem[] = PRIMARY_SHORT.map(({ shortPath, icon, label }) => ({
    href: toCtxPath('master', shortPath, ctx),
    icon,
    label,
  }))

  const moreItems: NavItem[] = MORE_SHORT.map(({ shortPath, icon, label }) => ({
    href: toCtxPath('master', shortPath, ctx),
    icon,
    label,
  }))

  return (
    <BottomNavShell
      items={primaryTabs}
      moreItems={moreItems}
      moreBadge={unread ?? 0}
      ariaLabel="Кабинет мастера"
      isActive={isActive}
    />
  )
}
