'use client'

import {
  LayoutDashboard,
  BarChart3,
  Users,
  CalendarDays,
  ScrollText,
  ShieldCheck,
  HeadphonesIcon,
  AlertTriangle,
  LogOut,
  MessageSquare,
  CreditCard,
  Banknote,
  ArrowLeftRight,
} from 'lucide-react'
import { BottomNavShell, type NavItem } from '@/components/shared/BottomNavShell'
import { CrossDomainLink } from '@/components/shared/CrossDomainLink'
import { useAuthStore } from '@/stores/auth'
import { useRouter } from 'next/navigation'
import { hasPermission, type FrontendPermission } from '@/lib/permissions'
import { showPaymentProcessingUi, showPayoutUi } from '@/lib/payment-visibility'

type PermNavItem = NavItem & {
  permission?: FrontendPermission
  /** Optional gate under Offline Settlement Mode. Default true. */
  visible?: () => boolean
}

const adminAllPrimary: PermNavItem[] = [
  { href: '/admin', icon: LayoutDashboard, label: 'Дашборд' },
  { href: '/admin/analytics', icon: BarChart3, label: 'Аналитика', permission: 'VIEW_ANALYTICS' },
  { href: '/admin/users', icon: Users, label: 'Юзеры', permission: 'VIEW_USERS' },
  { href: '/admin/bookings', icon: CalendarDays, label: 'Записи', permission: 'VIEW_BOOKINGS_ADMIN' },
]

const adminAllMore: PermNavItem[] = [
  { href: '/admin/moderation', icon: ShieldCheck, label: 'Модерация', permission: 'MODERATE_MASTERS' },
  { href: '/admin/users?needsAttention=true', icon: AlertTriangle, label: 'Внимание', permission: 'VIEW_USERS' },
  { href: '/admin/payments', icon: CreditCard, label: 'Платежи', permission: 'VIEW_PAYMENTS', visible: showPaymentProcessingUi },
  { href: '/admin/payouts', icon: Banknote, label: 'Выплаты', permission: 'VIEW_PAYOUTS', visible: showPayoutUi },
  { href: '/admin/audit', icon: ScrollText, label: 'Аудит', permission: 'VIEW_AUDIT_LOG' },
  { href: '/support', icon: HeadphonesIcon, label: 'Поддержка' },
]

const supportAllPrimary: PermNavItem[] = [
  { href: '/support', icon: LayoutDashboard, label: 'Дашборд' },
  { href: '/support/analytics', icon: BarChart3, label: 'Аналитика', permission: 'VIEW_ANALYTICS' },
  { href: '/support/bookings', icon: CalendarDays, label: 'Записи', permission: 'VIEW_BOOKINGS_ADMIN' },
  { href: '/support/users', icon: Users, label: 'Юзеры', permission: 'VIEW_USERS' },
  { href: '/support/tickets', icon: MessageSquare, label: 'Тикеты', permission: 'VIEW_TICKETS' },
  { href: '/support/payouts', icon: Banknote, label: 'Выплаты', permission: 'VIEW_PAYOUTS', visible: showPayoutUi },
]

function filterByPerm(items: PermNavItem[], role: string): NavItem[] {
  return items
    .filter(i => !i.visible || i.visible())
    .filter(i => !i.permission || hasPermission(role, i.permission))
    .map((i): NavItem => ({ href: i.href, icon: i.icon, label: i.label }))
}

function isActive(pathname: string, href: string) {
  return href === '/admin' || href === '/support'
    ? pathname === href
    : pathname.startsWith(href)
}

export function AdminBottomNav({ variant = 'admin' }: { variant?: 'admin' | 'support' }) {
  const { user, logout } = useAuthStore()
  const router = useRouter()
  const userRole = user?.role ?? ''

  function handleLogout() {
    logout()
    router.replace('/')
  }

  const primary = variant === 'admin'
    ? filterByPerm(adminAllPrimary, userRole)
    : filterByPerm(supportAllPrimary, userRole)

  const more = variant === 'admin'
    ? filterByPerm(adminAllMore, userRole)
    : undefined

  return (
    <BottomNavShell
      items={primary}
      moreItems={more && more.length > 0 ? more : undefined}
      moreExtra={
        <>
          {/* Persistent switch to the client app (audit #7): staff can always browse /
              book as a client. Cross-host anchor in prod; same-origin SPA link in dev. */}
          <CrossDomainLink
            targetCtx="client"
            path="/masters"
            className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-text-secondary hover:bg-surface-tinted hover:text-foreground transition-colors"
          >
            <ArrowLeftRight size={18} />
            Клиентский режим
          </CrossDomainLink>
          {variant === 'admin' && (
            <>
              <div className="border-t my-1" />
              <p className="px-3 pt-2 pb-1 text-xs font-semibold text-text-muted">Сессия</p>
              <button
                onClick={handleLogout}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-state-error hover:bg-state-error/10 transition-colors"
              >
                <LogOut size={18} />
                Выйти
              </button>
            </>
          )}
        </>
      }
      ariaLabel={variant === 'admin' ? 'Панель Admin' : 'Панель Support'}
      isActive={isActive}
    />
  )
}
