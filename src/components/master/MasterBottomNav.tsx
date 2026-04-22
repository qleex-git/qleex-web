'use client'

import { useMemo } from 'react'
import { showPayoutUi } from '@/lib/payment-visibility'
import {
  LayoutDashboard,
  Calendar,
  CalendarDays,
  User,
  Briefcase,
  Bell,
  Clock,
  ImageIcon,
  Star,
  TrendingUp,
  UsersRound,
  Wallet,
} from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { mastersApi } from '@/lib/api'
import { BottomNavShell, type NavItem } from '@/components/shared/BottomNavShell'
import { useHostContext } from '@/hooks/useHostContext'
import { toCtxPath } from '@/lib/urls'
import { useUnreadCount } from '@/hooks/useNotifications'

// ── Individual Master ──

const INDIVIDUAL_PRIMARY = [
  { shortPath: '/calendar', icon: Calendar, label: 'Календарь' },
  { shortPath: '/bookings', icon: CalendarDays, label: 'Записи' },
  { shortPath: '/clients', icon: User, label: 'Клиенты' },
  { shortPath: '/profile', icon: Briefcase, label: 'Профиль' },
]

const INDIVIDUAL_MORE = [
  { shortPath: '/notifications', icon: Bell, label: 'Уведомления' },
  { shortPath: '/dashboard', icon: LayoutDashboard, label: 'Дашборд' },
  { shortPath: '/schedule', icon: Clock, label: 'Расписание' },
  { shortPath: '/services', icon: Briefcase, label: 'Услуги' },
  { shortPath: '/portfolio', icon: ImageIcon, label: 'Портфолио' },
  { shortPath: '/reviews', icon: Star, label: 'Отзывы' },
  { shortPath: '/analytics', icon: TrendingUp, label: 'Аналитика' },
]

// ── Salon Owner ──

const SALON_PRIMARY = [
  { shortPath: '/calendar', icon: Calendar, label: 'Календарь' },
  { shortPath: '/clients', icon: User, label: 'Клиенты' },
  { shortPath: '/salon', icon: UsersRound, label: 'Мастера' },
  { shortPath: '/profile', icon: Briefcase, label: 'Профиль' },
]

type MoreItem = { shortPath: string; icon: typeof Bell; label: string; visible: boolean }

const SALON_MORE_DEFS: MoreItem[] = [
  { shortPath: '/notifications', icon: Bell, label: 'Уведомления',     visible: true },
  { shortPath: '/dashboard',     icon: LayoutDashboard, label: 'Дашборд', visible: true },
  { shortPath: '/bookings',      icon: CalendarDays, label: 'Записи',   visible: true },
  { shortPath: '/services',      icon: Briefcase, label: 'Услуги',      visible: true },
  { shortPath: '/reviews',       icon: Star, label: 'Отзывы',           visible: true },
  { shortPath: '/analytics',     icon: TrendingUp, label: 'Аналитика',  visible: true },
  { shortPath: '/payouts',       icon: Wallet, label: 'Выплаты',        visible: showPayoutUi() },
]

function isActive(pathname: string, href: string) {
  return pathname === href || (href !== '/master/dashboard' && href !== '/dashboard' && pathname.startsWith(href))
}

export function MasterBottomNav() {
  const ctx = useHostContext()
  const { data: unread } = useUnreadCount()
  const { data: myProfile } = useQuery({
    queryKey: ['master', 'me'],
    queryFn: () => mastersApi.getMyProfile().then((r) => r.data.data),
    retry: false,
  })
  const isSalonOwner = myProfile?.profileType === 'SALON_OWNER'

  const primaryDef = isSalonOwner ? SALON_PRIMARY : INDIVIDUAL_PRIMARY
  const moreDef = isSalonOwner
    ? SALON_MORE_DEFS.filter(i => i.visible)
    : INDIVIDUAL_MORE

  const primaryTabs: NavItem[] = primaryDef.map(({ shortPath, icon, label }) => ({
    href: toCtxPath('master', shortPath, ctx),
    icon,
    label,
  }))

  const moreItems: NavItem[] = useMemo(() =>
    moreDef.map(({ shortPath, icon, label }) => ({
      href: toCtxPath('master', shortPath, ctx),
      icon,
      label,
    })),
  [ctx, moreDef])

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
