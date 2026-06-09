'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import {
  LayoutDashboard, CalendarDays, Calendar, Briefcase, Clock, ImageIcon,
  LogOut, User, Star, TrendingUp, Users, UsersRound, Bell, Wallet, Package, MessageSquare, FileText,
} from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { mastersApi } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'
import { useRouter } from 'next/navigation'
import { useHostContext } from '@/hooks/useHostContext'
import { toCtxPath } from '@/lib/urls'
import { useUnreadCount } from '@/hooks/useNotifications'
import { useTeamUnreadCount } from '@/hooks/useTeamChat'
import { showPackagesUi, showPayoutUi } from '@/lib/payment-visibility'

interface NavItem { href: string; icon: React.ElementType; label: string; visible?: () => boolean }

const INDIVIDUAL_NAV: NavItem[] = [
  { href: '/dashboard', icon: LayoutDashboard, label: 'Дашборд' },
  { href: '/calendar', icon: Calendar, label: 'Календарь' },
  { href: '/bookings', icon: CalendarDays, label: 'Записи' },
  { href: '/clients', icon: Users, label: 'Клиенты' },
  { href: '/services', icon: Briefcase, label: 'Услуги' },
  { href: '/packages', icon: Package, label: 'Пакеты', visible: showPackagesUi },
  { href: '/schedule', icon: Clock, label: 'Расписание' },
  { href: '/portfolio', icon: ImageIcon, label: 'Портфолио' },
  { href: '/reviews', icon: Star, label: 'Отзывы' },
  { href: '/analytics', icon: TrendingUp, label: 'Аналитика' },
  { href: '/fns-partner', icon: FileText, label: '«Мой налог»', visible: showPayoutUi },
  { href: '/payouts', icon: Wallet, label: 'Выплаты', visible: showPayoutUi },
]

const SALON_NAV: NavItem[] = [
  { href: '/dashboard', icon: LayoutDashboard, label: 'Дашборд' },
  { href: '/calendar', icon: Calendar, label: 'Календарь' },
  { href: '/clients', icon: Users, label: 'Клиенты' },
  { href: '/salon', icon: UsersRound, label: 'Мастера' },
  { href: '/bookings', icon: CalendarDays, label: 'Записи' },
  { href: '/services', icon: Briefcase, label: 'Услуги' },
  { href: '/reviews', icon: Star, label: 'Отзывы' },
  { href: '/analytics', icon: TrendingUp, label: 'Аналитика' },
  { href: '/payouts', icon: Wallet, label: 'Выплаты', visible: showPayoutUi },
  { href: '/team-chat', icon: MessageSquare, label: 'Чат команды' },
]

const BOTTOM: NavItem[] = [
  { href: '/notifications', icon: Bell, label: 'Уведомления' },
  { href: '/profile', icon: User, label: 'Профиль' },
]

export function MasterSidebar() {
  const pathname = usePathname()
  const { user, logout } = useAuthStore()
  const router = useRouter()
  const ctx = useHostContext()
  const { data: unread } = useUnreadCount()
  const { data: myProfile } = useQuery({
    queryKey: ['master', 'me'],
    queryFn: () => mastersApi.getMyProfile().then((r) => r.data.data),
    retry: false,
  })
  const isSalonOwner = myProfile?.profileType === 'SALON_OWNER'
  const { data: teamUnread } = useTeamUnreadCount(isSalonOwner)

  const resolve = (href: string) => toCtxPath('master', href, ctx)
  const isActive = (href: string) => {
    const full = resolve(href)
    return pathname === full || (href !== '/dashboard' && pathname.startsWith(full))
  }

  const displayName = user?.name ?? 'Мастер'
  const initials = displayName.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()

  return (
    <aside className="hidden md:flex sticky top-0 h-dvh w-[208px] shrink-0 flex-col border-r border-border-rest bg-white">

      {/* Logo */}
      <div className="flex h-14 items-center gap-2 px-4">
        <span className="font-display text-lg font-bold bg-gradient-to-r from-[#7C3AED] to-[#D4AF37] bg-clip-text text-transparent">
          Qleex
        </span>
        <span className="rounded-full bg-primary/8 px-2 py-0.5 text-[10px] font-bold text-primary">
          Master
        </span>
      </div>

      {/* User card */}
      <div className="mx-2 mb-3 flex items-center gap-3 rounded-2xl bg-gradient-to-br from-primary/5 to-primary/10 px-3 py-3 ring-1 ring-primary/10">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary/80 text-[11px] font-bold text-white shadow-sm shadow-primary/25">
          {initials}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12px] font-semibold text-foreground leading-tight">{displayName}</p>
          <p className="truncate text-[10px] text-muted-foreground mt-0.5">{user?.phone ?? user?.email ?? ''}</p>
        </div>
      </div>

      {/* Main nav */}
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-2 py-1">
        {(isSalonOwner ? SALON_NAV : INDIVIDUAL_NAV)
          .filter(item => item.visible == null || item.visible())
          .map(({ href, icon: Icon, label }) => {
          const active = isActive(href)
          return (
            <Link
              key={href}
              href={resolve(href)}
              className={cn(
                'relative flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium transition-all duration-150',
                active
                  ? 'bg-primary text-white shadow-sm shadow-primary/20'
                  : 'text-text-secondary hover:bg-surface-tinted hover:text-foreground',
              )}
            >
              <Icon size={16} className="shrink-0" />
              {label}
              {href === '/bookings' && unread != null && unread > 0 && (
                <span className={cn(
                  'ml-auto flex h-[20px] min-w-[20px] items-center justify-center rounded-full px-1 text-[10px] font-bold leading-none',
                  active ? 'bg-white/25 text-white' : 'bg-primary text-white',
                )}>
                  {unread > 99 ? '99+' : unread}
                </span>
              )}
              {href === '/team-chat' && teamUnread != null && teamUnread > 0 && (
                <span className={cn(
                  'ml-auto flex h-[20px] min-w-[20px] items-center justify-center rounded-full px-1 text-[10px] font-bold leading-none',
                  active ? 'bg-white/25 text-white' : 'bg-primary text-white',
                )}>
                  {teamUnread > 99 ? '99+' : teamUnread}
                </span>
              )}
            </Link>
          )
        })}
      </nav>

      {/* Bottom section */}
      <div className="border-t border-border-rest px-2 py-2 space-y-0.5">
        {BOTTOM.map(({ href, icon: Icon, label }) => {
          const active = isActive(href)
          return (
            <Link
              key={href}
              href={resolve(href)}
              className={cn(
                'relative flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium transition-all duration-150',
                active
                  ? 'bg-primary text-white shadow-sm shadow-primary/20'
                  : 'text-text-secondary hover:bg-surface-tinted hover:text-foreground',
              )}
            >
              <Icon size={16} className="shrink-0" />
              {label}
              {href === '/notifications' && unread != null && unread > 0 && (
                <span className={cn(
                  'ml-auto flex h-[20px] min-w-[20px] items-center justify-center rounded-full px-1 text-[10px] font-bold leading-none',
                  active ? 'bg-white/25 text-white' : 'bg-primary text-white',
                )}>
                  {unread > 99 ? '99+' : unread}
                </span>
              )}
            </Link>
          )
        })}

        <button
          onClick={() => { logout(); router.replace('/auth') }}
          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium text-red-400 transition-colors hover:bg-red-50 hover:text-red-500"
        >
          <LogOut size={16} className="shrink-0" />
          Выйти
        </button>
      </div>
    </aside>
  )
}
