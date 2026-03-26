'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import {
  LayoutDashboard,
  Users,
  CalendarDays,
  ScrollText,
  BarChart3,
  ImageIcon,
  HeadphonesIcon,
  LogOut,
  ChevronRight,
  MessageSquare,
  CreditCard,
  Banknote,
} from 'lucide-react'
import { useAuthStore } from '@/stores/auth'
import { useRouter } from 'next/navigation'
import { useHostContext } from '@/hooks/useHostContext'
import { toCtxPath } from '@/lib/urls'
import { CrossDomainLink } from '@/components/shared/CrossDomainLink'
import { hasPermission, type FrontendPermission } from '@/lib/permissions'

interface NavItem {
  shortPath: string
  icon: React.ElementType
  label: string
  permission?: FrontendPermission
}

const ADMIN_NAV: NavItem[] = [
  { shortPath: '/dashboard', icon: LayoutDashboard, label: 'Дашборд' },
  { shortPath: '/analytics', icon: BarChart3, label: 'Аналитика', permission: 'VIEW_ANALYTICS' },
  { shortPath: '/users', icon: Users, label: 'Пользователи', permission: 'VIEW_USERS' },
  { shortPath: '/bookings', icon: CalendarDays, label: 'Записи', permission: 'VIEW_BOOKINGS_ADMIN' },
  { shortPath: '/payments', icon: CreditCard, label: 'Платежи', permission: 'VIEW_PAYMENTS' },
  { shortPath: '/payouts', icon: Banknote, label: 'Выплаты', permission: 'VIEW_PAYOUTS' },
  { shortPath: '/portfolio', icon: ImageIcon, label: 'Портфолио', permission: 'MODERATE_PORTFOLIO' },
  { shortPath: '/audit', icon: ScrollText, label: 'Аудит', permission: 'VIEW_AUDIT_LOG' },
]

const SUPPORT_NAV: NavItem[] = [
  { shortPath: '/dashboard', icon: LayoutDashboard, label: 'Дашборд' },
  { shortPath: '/analytics', icon: BarChart3, label: 'Аналитика', permission: 'VIEW_ANALYTICS' },
  { shortPath: '/bookings', icon: CalendarDays, label: 'Записи', permission: 'VIEW_BOOKINGS_ADMIN' },
  { shortPath: '/users', icon: Users, label: 'Пользователи', permission: 'VIEW_USERS' },
  { shortPath: '/tickets', icon: MessageSquare, label: 'Тикеты', permission: 'VIEW_TICKETS' },
  { shortPath: '/payouts', icon: Banknote, label: 'Выплаты', permission: 'VIEW_PAYOUTS' },
]

export function AdminSidebar({ variant = 'admin' }: { variant?: 'admin' | 'support' }) {
  const pathname = usePathname()
  const { user, logout } = useAuthStore()
  const router = useRouter()
  const ctx = useHostContext()
  const userRole = user?.role ?? ''

  const allItems = variant === 'admin' ? ADMIN_NAV : SUPPORT_NAV
  const shortItems = allItems.filter(i => !i.permission || hasPermission(userRole, i.permission))
  const title = variant === 'admin' ? 'Admin' : 'Support'
  const accent = variant === 'admin' ? 'text-sidebar-primary' : 'text-blue-600'

  const nav = shortItems.map(item => ({
    ...item,
    href: toCtxPath(variant, item.shortPath, ctx),
  }))

  const dashboardHref = nav[0]?.href

  function handleLogout() {
    logout()
    router.replace('/auth')
  }

  return (
    <aside className="hidden md:flex h-full w-56 shrink-0 flex-col border-r border-sidebar-border bg-sidebar">
      {/* Logo */}
      <div className="flex h-14 items-center gap-2 border-b border-sidebar-border px-4">
        <span className="text-lg font-bold font-display text-sidebar-foreground">Qleex</span>
        <span className={cn('text-xs font-semibold rounded-md bg-sidebar-accent px-1.5 py-0.5', accent)}>
          {title}
        </span>
      </div>

      {/* Nav */}
      <nav className="flex-1 space-y-0.5 px-2 py-3">
        {nav.map(({ href, icon: Icon, label }) => {
          const active = href === dashboardHref
            ? pathname === href
            : pathname.startsWith(href)
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                'flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors duration-[--duration-micro]',
                active
                  ? 'bg-sidebar-primary/10 text-sidebar-primary'
                  : 'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground'
              )}
            >
              <Icon size={16} />
              {label}
              {active && <ChevronRight size={14} className="ml-auto opacity-60" />}
            </Link>
          )
        })}
      </nav>

      {/* Footer */}
      <div className="border-t border-sidebar-border px-2 py-3 space-y-0.5">
        {variant === 'admin' && (
          <CrossDomainLink
            targetCtx="support"
            path="/dashboard"
            className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground transition-colors duration-[--duration-micro]"
          >
            <HeadphonesIcon size={16} />
            Поддержка
          </CrossDomainLink>
        )}
        <button
          onClick={handleLogout}
          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-sidebar-foreground/70 hover:bg-destructive/10 hover:text-destructive transition-colors duration-[--duration-micro]"
        >
          <LogOut size={16} />
          Выйти
        </button>
      </div>
    </aside>
  )
}
