'use client'

import { useRequireAuth } from '@/hooks/useRequireAuth'
import { useAuthStore } from '@/stores/auth'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import Link from 'next/link'
import { LogOut, LayoutDashboard, ChevronRight, HelpCircle, CreditCard, Smartphone, Tag, Bell, BarChart3, Shield, Lock, Mail, Pencil, User as UserIcon } from 'lucide-react'
import {
  showPaymentProcessingUi,
  showPromoCodesUi,
} from '@/lib/payment-visibility'
import { useRouter } from 'next/navigation'
import { PendingDeletionBanner } from '@/components/shared/PendingDeletionBanner'
import { useConsentUiStore } from '@/stores/consent-ui'

const ROLE_LABEL: Record<string, string> = {
  CLIENT: 'Клиент',
  MASTER: 'Мастер',
  ADMIN: 'Администратор',
  SUPPORT: 'Поддержка',
}

/* ── Skeleton ─────────────────────────────────────────────────────── */

function ProfileSkeleton() {
  return (
    <div data-testid="profile-skeleton" className="mx-auto max-w-2xl px-5 pt-8 sm:px-8 lg:max-w-4xl">
      <div className="rounded-2xl border border-border-rest bg-white p-6 flex items-center gap-5">
        <div className="h-20 w-20 rounded-full motion-shimmer shrink-0" />
        <div className="flex-1 space-y-2.5">
          <div className="h-5 w-44 rounded-full motion-shimmer" />
          <div className="h-3.5 w-28 rounded-full motion-shimmer" />
          <div className="h-5 w-16 rounded-lg motion-shimmer" />
        </div>
      </div>
      <div className="mt-4 space-y-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-[72px] w-full rounded-2xl motion-shimmer" />
        ))}
      </div>
    </div>
  )
}

/* ── Nav Card ─────────────────────────────────────────────────────── */

function NavCard({ href, icon: Icon, title, subtitle, onClick }: {
  href?: string
  icon: typeof BarChart3
  title: string
  subtitle: string
  onClick?: () => void
}) {
  const inner = (
    <div className="rounded-2xl border border-border-rest bg-white px-5 py-4 flex items-center justify-between transition-all duration-200 hover:shadow-[var(--shadow-elevated)] cursor-pointer">
      <div className="flex items-center gap-3.5">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-tinted">
          <Icon size={18} className="text-primary" />
        </div>
        <div>
          <p className="text-[14px] font-medium text-foreground">{title}</p>
          <p className="text-[12px] text-text-muted">{subtitle}</p>
        </div>
      </div>
      <ChevronRight size={16} className="text-text-muted" />
    </div>
  )

  if (onClick) return <button type="button" onClick={onClick} className="w-full text-left">{inner}</button>
  return <Link href={href!}>{inner}</Link>
}

/* ── Page ──────────────────────────────────────────────────────────── */

export default function ProfilePage() {
  const auth = useRequireAuth()
  const { user, logout, hydrated } = useAuthStore()
  const router = useRouter()

  if (!hydrated) return <ProfileSkeleton />
  if (!auth || !user) return null

  function handleLogout() {
    logout()
    router.replace('/')
  }

  const displayName = user.name ?? user.phone ?? user.email ?? 'Пользователь'
  const initials = displayName
    .split(' ')
    .map((w: string) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase() || 'Q'

  return (
    <div className="mx-auto max-w-2xl px-5 pt-8 pb-8 sm:px-8 lg:max-w-4xl">

      {/* Ambient gradient */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 h-64 -z-10"
        style={{ background: 'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(var(--raw-violet-rgb),0.08) 0%, transparent 70%)' }}
      />

      {/* Deletion banner */}
      <PendingDeletionBanner user={user} />

      {/* ═══ USER CARD ═══ */}
      <div className="rounded-2xl border border-border-rest bg-white p-6 flex items-center gap-5">
        <Avatar className="h-20 w-20 shrink-0">
          {user.avatarUrl && <AvatarImage src={user.avatarUrl} alt={displayName} />}
          <AvatarFallback className="bg-surface-tinted text-primary text-2xl font-bold">
            {initials}
          </AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0">
          <p className="font-display text-[20px] font-semibold text-foreground truncate">{displayName}</p>
          {user.phone && <p className="mt-0.5 text-[13px] text-text-muted">{user.phone}</p>}
          {user.email && <p className="text-[13px] text-text-muted truncate">{user.email}</p>}
          <span className="mt-2 inline-block rounded-full bg-surface-tinted px-3 py-1 text-[11px] font-medium text-primary">
            {ROLE_LABEL[user.role] ?? user.role}
          </span>
          {user.createdAt && (
            <p data-testid="member-since" className="mt-1.5 text-[11px] text-text-placeholder">
              Участник с {new Date(user.createdAt).toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' })}
            </p>
          )}
        </div>
        <Link
          href="/profile/edit"
          aria-label="Редактировать профиль"
          data-testid="profile-edit-link"
          className="flex size-10 shrink-0 items-center justify-center rounded-full text-text-secondary transition-colors hover:bg-surface-tinted hover:text-primary"
        >
          <Pencil size={16} />
        </Link>
      </div>

      {/* ═══ NAVIGATION CARDS ═══ */}
      {(() => {
        const isStaff = user.role === 'MASTER' || user.role === 'ADMIN' || user.role === 'SUPER_ADMIN'
        type NavItem = {
          key: string
          href?: string
          onClick?: () => void
          icon: typeof BarChart3
          title: string
          subtitle: string
          visible: boolean
        }
        const items: NavItem[] = [
          { key: 'edit',    href: '/profile/edit',          icon: UserIcon,        title: 'Редактировать профиль', subtitle: 'Имя, пол, дата рождения',        visible: true },
          { key: 'security', href: '/profile/security',     icon: Mail,            title: 'Email и безопасность',  subtitle: 'Привязка и смена email',         visible: true },
          { key: 'master',  href: '/master/dashboard',      icon: LayoutDashboard, title: 'Кабинет мастера',       subtitle: 'Управление записями и профилем', visible: isStaff },
          { key: 'stats',   href: '/profile/stats',         icon: BarChart3,       title: 'Моя статистика',        subtitle: 'Визиты, расходы, избранное',     visible: true },
          { key: 'tickets', href: '/tickets',               icon: HelpCircle,      title: 'Помощь',                subtitle: 'Мои обращения в поддержку',      visible: true },
          { key: 'promo',   href: '/profile/promo-codes',   icon: Tag,             title: 'Промокоды',             subtitle: 'Персональные скидки и акции',    visible: showPromoCodesUi() },
          { key: 'cards',   href: '/profile/cards',         icon: CreditCard,      title: 'Сохранённые карты',     subtitle: 'Управление способами оплаты',    visible: showPaymentProcessingUi() },
          { key: 'notifs',  href: '/profile/notifications', icon: Bell,            title: 'Уведомления',           subtitle: 'Push, email, SMS — настройки каналов', visible: true },
          { key: 'devices', href: '/profile/devices',       icon: Smartphone,      title: 'Доверенные устройства', subtitle: 'Устройства для быстрой оплаты',  visible: showPaymentProcessingUi() },
          { key: 'consent', onClick: () => useConsentUiStore.getState().openPreferences(), icon: Shield, title: 'Конфиденциальность', subtitle: 'Аналитика, маркетинг, cookie', visible: true },
          { key: 'privacy', href: '/settings/privacy', icon: Lock, title: 'Данные и удаление аккаунта', subtitle: 'Скачать данные, удалить аккаунт, права 152-ФЗ', visible: true },
        ]
        const visible = items.filter(i => i.visible)
        return (
          <div className="mt-6 space-y-3">
            {visible.map(item => (
              <NavCard
                key={item.key}
                href={item.href}
                onClick={item.onClick}
                icon={item.icon}
                title={item.title}
                subtitle={item.subtitle}
              />
            ))}
          </div>
        )
      })()}

      {/* ═══ LOGOUT ═══ */}
      {/* Data export + account deletion live в /settings/privacy (W2 audit-fix:
          убран duplicate чтобы не было double rate-limit hits + чтобы права 152-ФЗ
          были сгруппированы на одной focused page). */}
      <div className="mt-6">
        <button
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-full border border-state-error/20 py-3 text-[14px] font-medium text-state-error transition-colors hover:bg-state-error/5"
        >
          <LogOut size={16} />
          Выйти
        </button>
      </div>
    </div>
  )
}
