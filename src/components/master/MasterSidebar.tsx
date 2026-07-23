'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import {
  LayoutDashboard, CalendarDays, Calendar, Briefcase, Clock, ImageIcon,
  LogOut, User, TrendingUp, Users, UsersRound, Bell, Wallet, Package, MessageSquare, FileText, Sparkles, UserRoundCheck, Boxes, PiggyBank, Activity, Coins, Search, HandCoins, Star, CalendarSync, ArrowLeftRight, Award,
} from 'lucide-react'
import { COMMAND_PALETTE_EVENT } from '@/components/master/CommandPalette'
import { ThemeToggle } from '@/components/shared/ThemeToggle'
import { CrossDomainLink } from '@/components/shared/CrossDomainLink'
import { useQuery } from '@tanstack/react-query'
import { mastersApi } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'
import { useRouter } from 'next/navigation'
import { useHostContext } from '@/hooks/useHostContext'
import { toCtxPath } from '@/lib/urls'
import { useUnreadCount } from '@/hooks/useNotifications'
import { useTeamUnreadCount } from '@/hooks/useTeamChat'
import { useChatUnreadTotal } from '@/hooks/useChatInbox'
import { showPackagesUi, showPayoutUi } from '@/lib/payment-visibility'
import { isPaymentsEnabled } from '@/lib/payments-enabled'
import { isInventoryEnabled, isTaxEnabled, isDemandEnabled, isFinanceEnabled, isPayrollEnabled, isCalendarSyncEnabled } from '@/lib/features'
import { usePendingBookingsCount } from '@/hooks/usePendingBookingsCount'

interface NavItem { href: string; icon: React.ElementType; label: string; visible?: () => boolean }
interface NavGroup { section: string | null; items: NavItem[] }

// Grouped by mental model (mirrors Booksy/Fresha): operations · catalog · growth · analytics · money.
const INDIVIDUAL_GROUPS: NavGroup[] = [
  // Top (no header): home + the growth hub, which stands out by its Sparkles icon.
  { section: null, items: [
    { href: '/dashboard', icon: LayoutDashboard, label: 'Дашборд' },
    { href: '/promote', icon: Sparkles, label: 'Продвижение' },
  ] },
  { section: 'Работа', items: [
    { href: '/calendar', icon: Calendar, label: 'Календарь' },
    { href: '/bookings', icon: CalendarDays, label: 'Записи' },
    { href: '/chats', icon: MessageSquare, label: 'Чаты' },
    { href: '/schedule', icon: Clock, label: 'Расписание' },
    { href: '/calendar-sync', icon: CalendarSync, label: 'Синхронизация календаря', visible: isCalendarSyncEnabled },
    { href: '/clients', icon: Users, label: 'Клиенты' },
    { href: '/win-back', icon: UserRoundCheck, label: 'Возврат клиентов' },
  ] },
  { section: 'Витрина', items: [
    { href: '/services', icon: Briefcase, label: 'Услуги' },
    { href: '/packages', icon: Package, label: 'Пакеты', visible: showPackagesUi },
    { href: '/inventory', icon: Boxes, label: 'Склад', visible: isInventoryEnabled },
    { href: '/portfolio', icon: ImageIcon, label: 'Портфолио' },
    { href: '/credentials', icon: Award, label: 'Документы' },
    { href: '/reviews', icon: Star, label: 'Отзывы' },
  ] },
  { section: 'Аналитика и финансы', items: [
    { href: '/analytics', icon: TrendingUp, label: 'Аналитика' },
    { href: '/finance', icon: Coins, label: 'Финансы', visible: isFinanceEnabled },
    { href: '/demand', icon: Activity, label: 'Карта спроса', visible: isDemandEnabled },
    { href: '/tax', icon: PiggyBank, label: 'Налоги', visible: () => isTaxEnabled() && isPaymentsEnabled() },
    { href: '/fns-partner', icon: FileText, label: '«Мой налог»', visible: showPayoutUi },
    { href: '/payouts', icon: Wallet, label: 'Выплаты', visible: showPayoutUi },
  ] },
]

const SALON_GROUPS: NavGroup[] = [
  { section: null, items: [
    { href: '/dashboard', icon: LayoutDashboard, label: 'Дашборд' },
    { href: '/promote', icon: Sparkles, label: 'Продвижение' },
  ] },
  { section: 'Работа', items: [
    { href: '/calendar', icon: Calendar, label: 'Календарь' },
    { href: '/bookings', icon: CalendarDays, label: 'Записи' },
    { href: '/chats', icon: MessageSquare, label: 'Чаты' },
    { href: '/clients', icon: Users, label: 'Клиенты' },
    { href: '/win-back', icon: UserRoundCheck, label: 'Возврат клиентов' },
  ] },
  { section: 'Команда', items: [
    { href: '/salon', icon: UsersRound, label: 'Мастера' },
    { href: '/payroll', icon: HandCoins, label: 'ЗП', visible: isPayrollEnabled },
    { href: '/team-chat', icon: MessageSquare, label: 'Чат команды' },
  ] },
  { section: 'Витрина', items: [
    { href: '/services', icon: Briefcase, label: 'Услуги' },
    { href: '/credentials', icon: Award, label: 'Документы' },
    { href: '/reviews', icon: Star, label: 'Отзывы' },
  ] },
  { section: 'Аналитика и финансы', items: [
    { href: '/analytics', icon: TrendingUp, label: 'Аналитика' },
    { href: '/finance', icon: Coins, label: 'Финансы', visible: isFinanceEnabled },
    { href: '/payouts', icon: Wallet, label: 'Выплаты', visible: showPayoutUi },
  ] },
]

const BOTTOM: NavItem[] = [
  { href: '/notifications', icon: Bell, label: 'Уведомления' },
  { href: '/profile', icon: User, label: 'Профиль' },
]

/** One sidebar link. The badge is keyed by href: bookings→pending confirmations,
    notifications→unread, team-chat/chats→their unread totals. */
function renderNavLink(
  { href, icon: Icon, label }: NavItem,
  active: boolean,
  resolvedHref: string,
  unread?: number,
  teamUnread?: number,
  chatUnread?: number,
  pending?: number,
) {
  const badge = href === '/bookings' ? pending
    : href === '/notifications' ? unread
      : href === '/team-chat' ? teamUnread
        : href === '/chats' ? chatUnread
          : undefined
  return (
    <Link
      key={href}
      href={resolvedHref}
      className={cn(
        'relative flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-all duration-150',
        active
          ? 'bg-primary text-white shadow-sm shadow-primary/20'
          : 'text-text-secondary hover:bg-surface-tinted hover:text-foreground',
      )}
    >
      <Icon size={16} className="shrink-0" />
      {label}
      {badge != null && badge > 0 && (
        <span className={cn(
          'ml-auto flex h-[20px] min-w-[20px] items-center justify-center rounded-full px-1 text-2xs font-bold leading-none',
          active ? 'bg-white/25 text-white' : 'bg-primary text-white',
        )}>
          {badge > 99 ? '99+' : badge}
        </span>
      )}
    </Link>
  )
}

export function MasterSidebar() {
  const pathname = usePathname()
  const { user, logout } = useAuthStore()
  const router = useRouter()
  const ctx = useHostContext()
  const { data: unread } = useUnreadCount()
  const pending = usePendingBookingsCount()
  const { data: myProfile } = useQuery({
    queryKey: ['master', 'me'],
    queryFn: () => mastersApi.getMyProfile().then((r) => r.data.data),
    retry: false,
  })
  const isSalonOwner = myProfile?.profileType === 'SALON_OWNER'
  const { data: teamUnread } = useTeamUnreadCount(isSalonOwner)
  const { data: chatUnread } = useChatUnreadTotal()

  const resolve = (href: string) => toCtxPath('master', href, ctx)
  const isActive = (href: string) => {
    const full = resolve(href)
    return pathname === full || (href !== '/dashboard' && pathname.startsWith(full))
  }

  const displayName = user?.name ?? 'Мастер'
  const initials =
    displayName
      .split(' ')
      .filter(Boolean)
      .map(w => w[0] ?? '')
      .slice(0, 2)
      .join('')
      .toUpperCase() || 'М'

  return (
    <aside className="hidden md:flex sticky top-0 h-dvh w-[208px] shrink-0 flex-col overflow-y-auto rounded-br-[22px] border-r border-border-rest bg-card">

      {/* Logo */}
      <div className="flex h-14 items-center gap-2 px-4">
        <span className="font-display text-xl font-bold bg-gradient-to-r from-[#7C3AED] to-[#D4AF37] bg-clip-text text-transparent">
          Qleex
        </span>
        <span className="rounded-full bg-primary/8 px-2 py-0.5 text-2xs font-bold text-primary">
          Master
        </span>
      </div>

      {/* User card */}
      <div className="mx-2 mb-3 flex items-center gap-3 rounded-2xl bg-gradient-to-br from-primary/5 to-primary/10 px-3 py-3 ring-1 ring-primary/10">
        {myProfile?.avatarUrl ? (
          // Small decorative avatar from the master's profile photo (same
          // ['master','me'] query the profile form writes to → updates live on save).
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={myProfile.avatarUrl}
            alt={displayName}
            loading="eager"
            decoding="async"
            className="h-9 w-9 shrink-0 rounded-xl object-cover shadow-sm shadow-primary/25"
          />
        ) : (
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary/80 text-xs font-bold text-white shadow-sm shadow-primary/25">
            {initials}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold text-foreground leading-tight">{displayName}</p>
          <p className="truncate text-2xs text-muted-foreground mt-0.5">{user?.phone ?? user?.email ?? ''}</p>
        </div>
      </div>

      {/* Quick-jump — opens the ⌘K command palette (keyboard works app-wide; this is discoverability). */}
      <button
        type="button"
        onClick={() => window.dispatchEvent(new Event(COMMAND_PALETTE_EVENT))}
        aria-label="Быстрый переход"
        className="mx-2 mb-2 flex items-center gap-2 rounded-xl border border-border-rest bg-surface-tinted/60 px-3 py-2 text-xs text-muted-foreground transition-colors hover:bg-surface-tinted"
      >
        <Search size={14} className="shrink-0" />
        <span className="flex-1 text-left">Поиск…</span>
        <kbd className="rounded bg-card px-1.5 py-0.5 text-2xs font-semibold text-muted-foreground ring-1 ring-border-rest">⌘K</kbd>
      </button>

      {/* Main nav — grouped into labelled sections. No nested scroll: the items lay out fixed and
          the whole sidebar (<aside>) scrolls as one unit if the viewport is too short to fit them. */}
      <nav className="flex-1 space-y-2 px-2 py-1">
        {(isSalonOwner ? SALON_GROUPS : INDIVIDUAL_GROUPS).map((group) => {
          const items = group.items.filter((it) => it.visible == null || it.visible())
          if (items.length === 0) return null
          return (
            <div key={group.section ?? '_top'} className="space-y-0.5">
              {group.section && (
                <p className="px-3 pt-1 pb-0.5 text-2xs font-semibold uppercase tracking-wide text-muted-foreground/70">
                  {group.section}
                </p>
              )}
              {items.map((item) => renderNavLink(item, isActive(item.href), resolve(item.href), unread, teamUnread, chatUnread, pending))}
            </div>
          )
        })}
      </nav>

      {/* Bottom section — account/settings + theme + logout */}
      <div className="border-t border-border-rest px-2 py-2 space-y-0.5">
        {BOTTOM.map((item) => renderNavLink(item, isActive(item.href), resolve(item.href), unread, teamUnread, chatUnread, pending))}

        {/* Persistent switch back to the client app (audit #7): a master can
            always browse / book as a client. Cross-host anchor on
            master.qleex.com; same-origin SPA link in dev. */}
        <CrossDomainLink
          targetCtx="client"
          path="/masters"
          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-text-secondary transition-colors hover:bg-surface-tinted hover:text-foreground"
        >
          <ArrowLeftRight size={16} className="shrink-0" />
          Клиентский режим
        </CrossDomainLink>

        <ThemeToggle variant="sidebar" className="py-2 text-sm" />

        <button
          onClick={() => { logout(); router.replace('/auth') }}
          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-state-error transition-colors hover:bg-state-error/10"
        >
          <LogOut size={16} className="shrink-0" />
          Выйти
        </button>
      </div>
    </aside>
  )
}
