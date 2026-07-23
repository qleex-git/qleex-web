'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { showPaymentProcessingUi, showPayoutUi } from '@/lib/payment-visibility'
import {
  LayoutDashboard,
  Users,
  CalendarDays,
  ScrollText,
  ShieldCheck,
  Flag,
  BarChart3,
  HeadphonesIcon,
  LogOut,
  ChevronRight,
  MessageSquare,
  CreditCard,
  Banknote,
  ClipboardCheck,
  Mail,
  MapPinned,
  Globe,
  AlertTriangle,
  ArrowLeftRight,
} from 'lucide-react'
import { useAuthStore } from '@/stores/auth'
import { useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { adminApi } from '@/lib/admin-api'
import { useHostContext } from '@/hooks/useHostContext'
import { toCtxPath } from '@/lib/urls'
import { CrossDomainLink } from '@/components/shared/CrossDomainLink'
import { ThemeToggle } from '@/components/shared/ThemeToggle'
import { hasPermission, type FrontendPermission } from '@/lib/permissions'

interface NavItem {
  shortPath: string
  icon: React.ElementType
  label: string
  permission?: FrontendPermission
  /** Optional gating under Offline Settlement Mode. Default true (always visible). */
  visible?: () => boolean
}

function buildAdminNav(): NavItem[] {
  return [
    { shortPath: '/dashboard', icon: LayoutDashboard, label: 'Дашборд' },
    { shortPath: '/analytics', icon: BarChart3,       label: 'Аналитика',    permission: 'VIEW_ANALYTICS' },
    { shortPath: '/users',     icon: Users,           label: 'Пользователи', permission: 'VIEW_USERS' },
    { shortPath: '/bookings',  icon: CalendarDays,    label: 'Записи',       permission: 'VIEW_BOOKINGS_ADMIN' },
    { shortPath: '/tickets',   icon: MessageSquare,   label: 'Тикеты',       permission: 'VIEW_TICKETS' },
    { shortPath: '/payments',         icon: CreditCard,      label: 'Платежи',      permission: 'VIEW_PAYMENTS', visible: showPaymentProcessingUi },
    { shortPath: '/payouts',          icon: Banknote,        label: 'Выплаты',      permission: 'VIEW_PAYOUTS',  visible: showPayoutUi },
    { shortPath: '/moderation',       icon: ShieldCheck,     label: 'Модерация',    permission: 'MODERATE_MASTERS' },
    { shortPath: '/city-requests',    icon: Globe,           label: 'Заявки городов', permission: 'MODERATE_MASTERS' },
    { shortPath: '/location-quality', icon: MapPinned,       label: 'Качество адресов', permission: 'MODERATE_PORTFOLIO' },
    { shortPath: '/email-campaigns',  icon: Mail,            label: 'Email-рассылки', permission: 'MANAGE_EMAIL_CAMPAIGNS' },
    { shortPath: '/audit',            icon: ScrollText,      label: 'Аудит',        permission: 'VIEW_AUDIT_LOG' },
    { shortPath: '/abuse-reports',    icon: Flag,            label: 'Жалобы',       permission: 'VIEW_USERS' },
    { shortPath: '/staff',            icon: ShieldCheck,     label: 'Сотрудники',   permission: 'MANAGE_STAFF' },
    { shortPath: '/access-review',    icon: ClipboardCheck,  label: 'Сверка доступа', permission: 'CHANGE_USER_ROLE' },
  ]
}

function buildSupportNav(): NavItem[] {
  return [
    { shortPath: '/dashboard', icon: LayoutDashboard, label: 'Дашборд' },
    { shortPath: '/analytics', icon: BarChart3,       label: 'Аналитика',    permission: 'VIEW_ANALYTICS' },
    { shortPath: '/bookings',  icon: CalendarDays,    label: 'Записи',       permission: 'VIEW_BOOKINGS_ADMIN' },
    { shortPath: '/users',     icon: Users,           label: 'Пользователи', permission: 'VIEW_USERS' },
    { shortPath: '/tickets',   icon: MessageSquare,   label: 'Тикеты',       permission: 'VIEW_TICKETS' },
    { shortPath: '/payouts',   icon: Banknote,        label: 'Выплаты',      permission: 'VIEW_PAYOUTS', visible: showPayoutUi },
  ]
}

export function AdminSidebar({ variant = 'admin' }: { variant?: 'admin' | 'support' }) {
  const pathname = usePathname()
  const { user, logout } = useAuthStore()
  const router = useRouter()
  const ctx = useHostContext()
  const userRole = user?.role ?? ''

  const allItems = (variant === 'admin' ? buildAdminNav() : buildSupportNav())
    .filter(i => !i.visible || i.visible())
  const shortItems = allItems.filter(i => !i.permission || hasPermission(userRole, i.permission))
  const title = variant === 'admin' ? 'Admin' : 'Support'
  const accent = variant === 'admin'
    ? 'text-purple-700 dark:text-purple-300'
    : 'text-blue-700 dark:text-blue-300'

  // Sidebar "needs attention" counters (admin only, requires VIEW_USERS). Polled
  // gently so the badges stay fresh without hammering the endpoint.
  const canSeeCounts = variant === 'admin' && hasPermission(userRole, 'VIEW_USERS')
  const { data: counts } = useQuery({
    queryKey: ['admin', 'pending-counts'],
    queryFn: () => adminApi.pendingCounts().then((r) => r.data.data),
    enabled: canSeeCounts,
    refetchInterval: 60_000,
    staleTime: 30_000,
  })
  // Approximate count of the `?needsAttention=true` population (pending moderation +
  // unverified addresses). Unverified-contact users also match the filter but have no
  // cheap aggregate count; portfolio-pending is intentionally excluded (not in the filter).
  const attentionTotal = (counts?.moderationPending ?? 0) + (counts?.addressesNeedingVerification ?? 0)

  const nav: { href: string; icon: React.ElementType; label: string; badge?: number }[] = shortItems.map(item => ({
    icon: item.icon,
    label: item.label,
    href: toCtxPath(variant, item.shortPath, ctx),
    badge: item.shortPath === '/moderation' ? (counts?.moderationPending || undefined) : undefined,
  }))

  // "Требуют внимания" shortcut → users list filtered to unverified addresses /
  // pending moderation (replaces the removed /portfolio + /master-addresses tabs).
  if (canSeeCounts) {
    nav.push({
      href: `${toCtxPath(variant, '/users', ctx)}?needsAttention=true`,
      icon: AlertTriangle,
      label: 'Требуют внимания',
      badge: attentionTotal || undefined,
    })
  }

  const dashboardHref = nav[0]?.href

  function handleLogout() {
    logout()
    router.replace('/auth')
  }

  return (
    <aside className="hidden md:flex h-full w-56 shrink-0 flex-col border-r bg-card">
      {/* Logo */}
      <div className="flex h-14 items-center gap-2 border-b px-4">
        <span className="text-xl font-bold text-primary">Qleex</span>
        <span className={cn('text-xs font-semibold rounded-md bg-surface-tinted px-1.5 py-0.5', accent)}>
          {title}
        </span>
      </div>

      {/* Nav */}
      <nav className="flex-1 space-y-0.5 px-2 py-3">
        {nav.map(({ href, icon: Icon, label, badge }) => {
          // Query-string shortcut (Требуют внимания) must not steal active state from /users.
          const hasQuery = href.includes('?')
          const active = hasQuery
            ? false
            : href === dashboardHref
              ? pathname === href
              : pathname.startsWith(href)
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                'flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                active
                  ? 'bg-primary/10 text-primary'
                  : 'text-text-muted hover:bg-surface-tinted hover:text-foreground'
              )}
            >
              <Icon size={16} />
              {label}
              {badge != null && badge > 0 && (
                <span className="ml-auto inline-flex min-w-5 items-center justify-center rounded-full bg-state-warning/15 px-1.5 text-xs font-semibold text-state-warning">
                  {badge}
                </span>
              )}
              {active && badge == null && <ChevronRight size={14} className="ml-auto opacity-60" />}
            </Link>
          )
        })}
      </nav>

      {/* Footer */}
      <div className="border-t px-2 py-3 space-y-0.5">
        {variant === 'admin' && (
          <CrossDomainLink
            targetCtx="support"
            path="/dashboard"
            className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-text-muted hover:bg-surface-tinted hover:text-foreground transition-colors"
          >
            <HeadphonesIcon size={16} />
            Поддержка
          </CrossDomainLink>
        )}
        {/* Persistent switch to the client app (audit #7): staff can always browse / book
            as a client. Cross-host anchor in prod; same-origin SPA link in dev. */}
        <CrossDomainLink
          targetCtx="client"
          path="/masters"
          className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-text-muted hover:bg-surface-tinted hover:text-foreground transition-colors"
        >
          <ArrowLeftRight size={16} />
          Клиентский режим
        </CrossDomainLink>
        <ThemeToggle variant="sidebar" />

        <button
          onClick={handleLogout}
          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-text-muted hover:bg-state-error/10 hover:text-state-error transition-colors"
        >
          <LogOut size={16} />
          Выйти
        </button>
      </div>
    </aside>
  )
}
