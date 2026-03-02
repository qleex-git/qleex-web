'use client'

import {
  LayoutDashboard,
  CalendarDays,
  User,
  Briefcase,
  Clock,
  ImageIcon,
  Crown,
  Building2,
} from 'lucide-react'
import { BottomNavShell, type NavItem } from '@/components/shared/BottomNavShell'

const primaryTabs: NavItem[] = [
  { href: '/master/dashboard', icon: LayoutDashboard, label: 'Дашборд' },
  { href: '/master/bookings', icon: CalendarDays, label: 'Записи' },
  { href: '/master/profile', icon: User, label: 'Профиль' },
  { href: '/master/services', icon: Briefcase, label: 'Услуги' },
]

const moreItems: NavItem[] = [
  { href: '/master/schedule', icon: Clock, label: 'Расписание' },
  { href: '/master/portfolio', icon: ImageIcon, label: 'Портфолио' },
  { href: '/master/subscription', icon: Crown, label: 'Подписка' },
  { href: '/master/salon', icon: Building2, label: 'Салон' },
]

function isActive(pathname: string, href: string) {
  return pathname === href || (href !== '/master/dashboard' && pathname.startsWith(href))
}

export function MasterBottomNav() {
  return (
    <BottomNavShell
      items={primaryTabs}
      moreItems={moreItems}
      ariaLabel="Кабинет мастера"
      isActive={isActive}
    />
  )
}
