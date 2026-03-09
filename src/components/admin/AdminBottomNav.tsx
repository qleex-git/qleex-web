'use client'

import {
  LayoutDashboard,
  BarChart3,
  Users,
  CalendarDays,
  ScrollText,
  ImageIcon,
  HeadphonesIcon,
  LogOut,
  MessageSquare,
} from 'lucide-react'
import { BottomNavShell, type NavItem } from '@/components/shared/BottomNavShell'
import { useAuthStore } from '@/stores/auth'
import { useRouter } from 'next/navigation'

const adminPrimary: NavItem[] = [
  { href: '/admin', icon: LayoutDashboard, label: 'Дашборд' },
  { href: '/admin/analytics', icon: BarChart3, label: 'Аналитика' },
  { href: '/admin/users', icon: Users, label: 'Юзеры' },
  { href: '/admin/bookings', icon: CalendarDays, label: 'Записи' },
]

const adminMore: NavItem[] = [
  { href: '/admin/portfolio', icon: ImageIcon, label: 'Портфолио' },
  { href: '/admin/audit', icon: ScrollText, label: 'Аудит' },
  { href: '/support', icon: HeadphonesIcon, label: 'Поддержка' },
]

const supportPrimary: NavItem[] = [
  { href: '/support', icon: LayoutDashboard, label: 'Дашборд' },
  { href: '/support/bookings', icon: CalendarDays, label: 'Записи' },
  { href: '/support/users', icon: Users, label: 'Юзеры' },
  { href: '/support/tickets', icon: MessageSquare, label: 'Тикеты' },
]

function isActive(pathname: string, href: string) {
  return href === '/admin' || href === '/support'
    ? pathname === href
    : pathname.startsWith(href)
}

export function AdminBottomNav({ variant = 'admin' }: { variant?: 'admin' | 'support' }) {
  const { logout } = useAuthStore()
  const router = useRouter()

  function handleLogout() {
    logout()
    router.replace('/')
  }

  const primary = variant === 'admin' ? adminPrimary : supportPrimary
  const more = variant === 'admin' ? adminMore : undefined

  return (
    <BottomNavShell
      items={primary}
      moreItems={more}
      moreExtra={
        variant === 'admin' ? (
          <>
            <div className="border-t my-1" />
            <p className="px-3 pt-2 pb-1 text-xs font-semibold text-muted-foreground">Сессия</p>
            <button
              onClick={handleLogout}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-destructive hover:bg-destructive/10 transition-colors"
            >
              <LogOut size={18} />
              Выйти
            </button>
          </>
        ) : undefined
      }
      ariaLabel={variant === 'admin' ? 'Панель Admin' : 'Панель Support'}
      isActive={isActive}
    />
  )
}
