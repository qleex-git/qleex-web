'use client'

import { useMemo } from 'react'
import { showPackagesUi, showPayoutUi } from '@/lib/payment-visibility'
import { isPaymentsEnabled } from '@/lib/payments-enabled'
import {
  LayoutDashboard,
  Calendar,
  CalendarDays,
  User,
  Briefcase,
  Bell,
  Clock,
  ImageIcon,
  TrendingUp,
  Coins,
  HandCoins,
  UsersRound,
  Wallet,
  Sparkles,
  Package,
  FileText,
  MessageSquare,
  UserRoundCheck,
  Boxes,
  Star,
  CalendarSync,
  ArrowLeftRight,
  Activity,
  PiggyBank,
  LifeBuoy,
} from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { mastersApi } from '@/lib/api'
import { BottomNavShell, type NavItem, type MoreSection } from '@/components/shared/BottomNavShell'
import { CrossDomainLink } from '@/components/shared/CrossDomainLink'
import { useHostContext } from '@/hooks/useHostContext'
import { toCtxPath } from '@/lib/urls'
import { useUnreadCount } from '@/hooks/useNotifications'
import { useChatUnreadTotal } from '@/hooks/useChatInbox'
import { usePendingBookingsCount } from '@/hooks/usePendingBookingsCount'
import { isInventoryEnabled, isFinanceEnabled, isPayrollEnabled, isCalendarSyncEnabled, isDemandEnabled, isTaxEnabled } from '@/lib/features'

// ── Individual Master ──

// Chat is a daily, messenger-first surface → it lives in the primary row (not buried in "Ещё").
// Profile is occasional, so it moves into the "Аккаунт" group of the "Ещё" sheet.
const INDIVIDUAL_PRIMARY = [
  { shortPath: '/calendar', icon: Calendar, label: 'Календарь' },
  { shortPath: '/bookings', icon: CalendarDays, label: 'Записи' },
  { shortPath: '/chats', icon: MessageSquare, label: 'Чаты' },
  { shortPath: '/clients', icon: User, label: 'Клиенты' },
]

type MoreDef = { shortPath: string; icon: typeof Bell; label: string; visible?: boolean }
type MoreSectionDef = { label: string; items: MoreDef[] }

// "Ещё" sheet grouped by the same categories as the desktop sidebar.
const INDIVIDUAL_MORE_SECTIONS: MoreSectionDef[] = [
  { label: 'Продвижение', items: [{ shortPath: '/promote', icon: Sparkles, label: 'Продвижение' }] },
  { label: 'Работа', items: [
    { shortPath: '/dashboard', icon: LayoutDashboard, label: 'Дашборд' },
    { shortPath: '/schedule', icon: Clock, label: 'Расписание' },
    { shortPath: '/calendar-sync', icon: CalendarSync, label: 'Синхронизация календаря', visible: isCalendarSyncEnabled() },
    { shortPath: '/win-back', icon: UserRoundCheck, label: 'Возврат клиентов' },
  ] },
  { label: 'Витрина', items: [
    { shortPath: '/services', icon: Briefcase, label: 'Услуги' },
    { shortPath: '/packages', icon: Package, label: 'Пакеты', visible: showPackagesUi() },
    { shortPath: '/inventory', icon: Boxes, label: 'Склад', visible: isInventoryEnabled() },
    { shortPath: '/portfolio', icon: ImageIcon, label: 'Портфолио' },
    { shortPath: '/reviews', icon: Star, label: 'Отзывы' },
  ] },
  { label: 'Аналитика и финансы', items: [
    { shortPath: '/analytics', icon: TrendingUp, label: 'Аналитика' },
    { shortPath: '/finance', icon: Coins, label: 'Финансы', visible: isFinanceEnabled() },
    // Same order and gating as the desktop sidebar (MasterSidebar INDIVIDUAL_GROUPS):
    // without these two the /demand and /tax pages exist and route, but are
    // unreachable from a phone — the sheet is the only master nav on mobile.
    { shortPath: '/demand', icon: Activity, label: 'Карта спроса', visible: isDemandEnabled() },
    { shortPath: '/tax', icon: PiggyBank, label: 'Налоги', visible: isTaxEnabled() && isPaymentsEnabled() },
    { shortPath: '/payouts', icon: Wallet, label: 'Выплаты', visible: showPayoutUi() },
    { shortPath: '/fns-partner', icon: FileText, label: '«Мой налог»', visible: showPayoutUi() },
  ] },
  { label: 'Аккаунт', items: [
    { shortPath: '/profile', icon: Briefcase, label: 'Профиль' },
    { shortPath: '/notifications', icon: Bell, label: 'Уведомления' },
    { shortPath: '/tickets', icon: LifeBuoy, label: 'Поддержка' },
  ] },
]

const SALON_MORE_SECTIONS: MoreSectionDef[] = [
  { label: 'Продвижение', items: [{ shortPath: '/promote', icon: Sparkles, label: 'Продвижение' }] },
  { label: 'Работа', items: [
    { shortPath: '/dashboard', icon: LayoutDashboard, label: 'Дашборд' },
    { shortPath: '/bookings', icon: CalendarDays, label: 'Записи' },
    { shortPath: '/win-back', icon: UserRoundCheck, label: 'Возврат клиентов' },
  ] },
  { label: 'Команда', items: [
    { shortPath: '/payroll', icon: HandCoins, label: 'ЗП', visible: isPayrollEnabled() },
    { shortPath: '/team-chat', icon: MessageSquare, label: 'Чат команды' },
  ] },
  { label: 'Витрина', items: [
    { shortPath: '/services', icon: Briefcase, label: 'Услуги' },
    { shortPath: '/reviews', icon: Star, label: 'Отзывы' },
  ] },
  { label: 'Аналитика и финансы', items: [
    { shortPath: '/analytics', icon: TrendingUp, label: 'Аналитика' },
    { shortPath: '/finance', icon: Coins, label: 'Финансы', visible: isFinanceEnabled() },
    { shortPath: '/payouts', icon: Wallet, label: 'Выплаты', visible: showPayoutUi() },
  ] },
  { label: 'Аккаунт', items: [
    { shortPath: '/profile', icon: Briefcase, label: 'Профиль' },
    { shortPath: '/notifications', icon: Bell, label: 'Уведомления' },
    { shortPath: '/tickets', icon: LifeBuoy, label: 'Поддержка' },
  ] },
]

// ── Salon Owner ──

const SALON_PRIMARY = [
  { shortPath: '/calendar', icon: Calendar, label: 'Календарь' },
  { shortPath: '/chats', icon: MessageSquare, label: 'Чаты' },
  { shortPath: '/clients', icon: User, label: 'Клиенты' },
  { shortPath: '/salon', icon: UsersRound, label: 'Мастера' },
]

function isActive(pathname: string, href: string) {
  return pathname === href || (href !== '/master/dashboard' && href !== '/dashboard' && pathname.startsWith(href))
}

export function MasterBottomNav() {
  const ctx = useHostContext()
  const { data: unread } = useUnreadCount()
  const { data: chatUnread } = useChatUnreadTotal()
  const pending = usePendingBookingsCount()
  const { data: myProfile } = useQuery({
    queryKey: ['master', 'me'],
    queryFn: () => mastersApi.getMyProfile().then((r) => r.data.data),
    retry: false,
  })
  const isSalonOwner = myProfile?.profileType === 'SALON_OWNER'

  const primaryDef = isSalonOwner ? SALON_PRIMARY : INDIVIDUAL_PRIMARY
  const moreSectionDefs = isSalonOwner ? SALON_MORE_SECTIONS : INDIVIDUAL_MORE_SECTIONS

  const primaryTabs: NavItem[] = primaryDef.map(({ shortPath, icon, label }) => ({
    href: toCtxPath('master', shortPath, ctx),
    icon,
    label,
    badge: shortPath === '/chats' ? (chatUnread ?? 0)
      : shortPath === '/bookings' ? (pending ?? 0)
        : undefined,
  }))

  // Resolve hrefs, drop flag-hidden items, then drop any section left empty.
  const moreSections: MoreSection[] = useMemo(() =>
    moreSectionDefs
      .map((s) => ({
        label: s.label,
        items: s.items
          .filter((it) => it.visible !== false)
          .map(({ shortPath, icon, label }) => ({ href: toCtxPath('master', shortPath, ctx), icon, label })),
      }))
      .filter((s) => s.items.length > 0),
  [ctx, moreSectionDefs])

  return (
    <BottomNavShell
      items={primaryTabs}
      moreSections={moreSections}
      moreBadge={unread ?? 0}
      moreExtra={
        // Persistent client-context switch inside «Ещё» (audit #7) — the mobile
        // twin of the sidebar link. Lets a master jump back to browse / book as
        // a client.
        <div className="mt-1 border-t border-border-rest pt-1">
          <CrossDomainLink
            targetCtx="client"
            path="/masters"
            className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-foreground transition-colors hover:bg-surface-tinted"
          >
            <ArrowLeftRight size={18} />
            Клиентский режим
          </CrossDomainLink>
        </div>
      }
      ariaLabel="Кабинет мастера"
      isActive={isActive}
    />
  )
}
