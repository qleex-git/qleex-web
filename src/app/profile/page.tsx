'use client'

import { useState } from 'react'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { useAuthStore } from '@/stores/auth'
import { isTelegramNotificationsEnabled, isPhoneAuthEnabled, isReferralEnabled } from '@/lib/features'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Card } from '@/components/ui/card'
import Link from 'next/link'
import {
  LogOut, ChevronRight, Pencil, LayoutDashboard, Briefcase,
  // АККАУНТ
  User as UserIcon, MapPin, CreditCard,
  // БЕЗОПАСНОСТЬ
  Mail,
  // АКТИВНОСТЬ
  CalendarDays, BarChart3, Heart, Tag, Gift,
  // УВЕДОМЛЕНИЯ
  Bell,
  // ПРИВАТНОСТЬ
  Shield,
  // ПОДДЕРЖКА
  HelpCircle,
  // О ПРИЛОЖЕНИИ
  Info,
} from 'lucide-react'
import {
  showPaymentProcessingUi,
  showPromoCodesUi,
} from '@/lib/payment-visibility'
import { maskEmail, maskPhone } from '@/lib/identifier-mask'
import { useSessions, useRevokeOtherSessions } from '@/hooks/useSessions'
import { useRouter } from 'next/navigation'
import { PendingDeletionBanner } from '@/components/shared/PendingDeletionBanner'
import { ConfirmDestructiveDialog } from '@/components/shared/ConfirmDestructiveDialog'
import { useConsentUiStore } from '@/stores/consent-ui'
import { CrossDomainLink } from '@/components/shared/CrossDomainLink'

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
      <Card padding="lg" className="flex-row items-center gap-5">
        <div className="h-20 w-20 rounded-full motion-shimmer shrink-0" />
        <div className="flex-1 space-y-2.5">
          <div className="h-5 w-44 rounded-full motion-shimmer" />
          <div className="h-3.5 w-28 rounded-full motion-shimmer" />
          <div className="h-5 w-16 rounded-lg motion-shimmer" />
        </div>
      </Card>
      <div className="mt-4 space-y-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-[72px] w-full rounded-2xl motion-shimmer" />
        ))}
      </div>
    </div>
  )
}

/* ── Section + Nav Card ───────────────────────────────────────────── */

function SectionHeader({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mt-8 mb-3 px-1 text-xs font-semibold uppercase tracking-[0.06em] text-text-muted">
      {children}
    </h2>
  )
}

function NavCard({ href, icon: Icon, title, subtitle, onClick }: {
  href?: string
  icon: typeof BarChart3
  title: string
  subtitle: string
  onClick?: () => void
}) {
  const inner = (
    <Card padding="none" className="px-5 py-4 flex-row items-center justify-between transition-all duration-200 hover:shadow-[var(--shadow-lifted)] cursor-pointer">
      <div className="flex items-center gap-3.5">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-tinted">
          <Icon size={18} className="text-primary" />
        </div>
        <div>
          <p className="text-sm font-medium text-foreground">{title}</p>
          <p className="text-xs text-text-muted">{subtitle}</p>
        </div>
      </div>
      <ChevronRight size={16} className="text-text-muted" />
    </Card>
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

  const isClient = user.role === 'CLIENT'
  // «Кабинет мастера» is MASTER-only. Under strict surface isolation the master
  // cabinet admits only MASTER (MasterLayout/canAccessMaster), so showing this
  // link to ADMIN/SUPER_ADMIN would dead-end (the master layout bounces them).
  const isMaster = user.role === 'MASTER'
  const showPayments = showPaymentProcessingUi()
  const showPromos = showPromoCodesUi()
  // «Стать мастером» CTA only for plain CLIENT; «Кабинет мастера» for masters.
  // Section header is suppressed when both branches are off to avoid an
  // orphaned «Действия» heading for staff-only accounts.
  const hasActionItems = isClient || isMaster

  return (
    <div className="mx-auto max-w-2xl px-5 pt-8 pb-12 sm:px-8 lg:max-w-4xl">

      {/* Ambient gradient */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 h-64 -z-10"
        style={{ background: 'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(var(--q-primary-rgb),0.08) 0%, transparent 70%)' }}
      />

      {/* Deletion banner */}
      <PendingDeletionBanner user={user} />

      {/* ═══ USER CARD ═══ */}
      <Card padding="lg" className="flex-row items-center gap-5">
        <Avatar className="h-20 w-20 shrink-0">
          {user.avatarUrl && <AvatarImage src={user.avatarUrl} alt={displayName} />}
          <AvatarFallback className="bg-surface-tinted text-primary text-2xl font-bold">
            {initials}
          </AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0">
          <p className="font-display text-xl font-semibold text-foreground truncate">{displayName}</p>
          {/* Mask identifiers in the hero card too — the security page hardens
              the same over-the-shoulder leak, and a shared device can see this
              hero card without unlocking any sub-page. */}
          {user.phone && <p className="mt-0.5 text-sm text-text-muted">{maskPhone(user.phone)}</p>}
          {user.email && <p className="text-sm text-text-muted truncate">{maskEmail(user.email)}</p>}
          <span className="mt-2 inline-block rounded-full bg-surface-tinted px-3 py-1 text-xs font-medium text-primary">
            {ROLE_LABEL[user.role] ?? user.role}
          </span>
          {user.createdAt && (
            <p data-testid="member-since" className="mt-1.5 text-xs text-text-placeholder">
              Участник с {new Date(user.createdAt).toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' })}
            </p>
          )}
        </div>
        <Link
          href="/profile/edit"
          aria-label="Редактировать профиль"
          data-testid="profile-edit-link"
          className="flex size-11 shrink-0 items-center justify-center rounded-full text-text-secondary transition-[color,background-color,transform] hover:bg-surface-tinted hover:text-primary active:scale-[0.95]"
        >
          <Pencil size={16} />
        </Link>
      </Card>

      {/* ═══ АККАУНТ ═══ */}
      <SectionHeader>Аккаунт</SectionHeader>
      <div className="space-y-3">
        <NavCard href="/profile/edit" icon={UserIcon} title="Профиль" subtitle="Имя, пол, дата рождения, аватар" />
        <NavCard href="/profile/addresses" icon={MapPin} title="Адреса" subtitle="Сохранённые адреса для записи" />
        {showPayments && (
          <NavCard href="/profile/cards" icon={CreditCard} title="Способы оплаты" subtitle="Карты и сертификаты" />
        )}
      </div>

      {/* ═══ БЕЗОПАСНОСТЬ И ВХОД ═══ */}
      <SectionHeader>Безопасность и вход</SectionHeader>
      <div className="space-y-3">
        <NavCard href="/profile/security" icon={Mail} title={isPhoneAuthEnabled() ? 'Email и телефон' : 'Email'} subtitle="Маска · смена" />
        {/* Stage 2: «Сессии и устройства» здесь */}
        {/* Stage 4: «Подключённые сервисы» здесь */}
        {/* Stage 5: «Уведомления о входе» здесь */}
      </div>

      {/* ═══ АКТИВНОСТЬ ═══ */}
      <SectionHeader>Активность</SectionHeader>
      <div className="space-y-3">
        <NavCard href="/bookings" icon={CalendarDays} title="Мои записи" subtitle="Предстоящие и история" />
        <NavCard href="/profile/stats" icon={BarChart3} title="Статистика" subtitle="Визиты, расходы, мастера" />
        <NavCard href="/favorites" icon={Heart} title="Избранное" subtitle="Мастера и услуги" />
        {showPromos && (
          <NavCard href="/profile/promo-codes" icon={Tag} title="Промокоды и сертификаты" subtitle="Активные и история" />
        )}
        {/* Referral programme — gated on NEXT_PUBLIC_REFERRAL_ENABLED (default OFF until the
            payments rail is live; the reward is a promo code and promo codes are refused
            while payments are off). Deliberately NOT gated on showPromos: the invite link
            and the invitation graph work today, only the discount is dormant. */}
        {isReferralEnabled() && (
          <NavCard href="/profile/referrals" icon={Gift} title="Приглашайте друзей" subtitle="Личная ссылка и ваши награды" />
        )}
      </div>

      {/* ═══ УВЕДОМЛЕНИЯ ═══ */}
      <SectionHeader>Уведомления</SectionHeader>
      <div className="space-y-3">
        <NavCard href="/profile/notifications" icon={Bell} title="Каналы и события" subtitle={['Push', 'email', isPhoneAuthEnabled() && 'SMS', isTelegramNotificationsEnabled() && 'Telegram'].filter(Boolean).join(', ')} />
        {/* Stage 5: «По событиям» + «Тихие часы» здесь */}
      </div>

      {/* ═══ ПРИВАТНОСТЬ И ДАННЫЕ ═══ */}
      <SectionHeader>Приватность и данные</SectionHeader>
      <div className="space-y-3">
        <NavCard
          onClick={() => useConsentUiStore.getState().openPreferences()}
          icon={Shield}
          title="Конфиденциальность"
          subtitle="Cookies, аналитика, маркетинг"
        />
        <NavCard
          href="/settings/privacy"
          icon={Shield}
          title="Данные и удаление аккаунта"
          subtitle="Скачать данные, удалить аккаунт, права 152-ФЗ"
        />
      </div>

      {/* ═══ ПОДДЕРЖКА ═══ */}
      <SectionHeader>Поддержка</SectionHeader>
      <div className="space-y-3">
        <NavCard href="/help" icon={HelpCircle} title="Помощь и FAQ" subtitle="Частые вопросы и инструкции" />
        <NavCard href="/tickets" icon={HelpCircle} title="Мои обращения" subtitle="Открытые и закрытые тикеты" />
      </div>

      {/* ═══ О ПРИЛОЖЕНИИ ═══ */}
      <SectionHeader>О приложении</SectionHeader>
      <div className="space-y-3">
        <NavCard href="/profile/about" icon={Info} title="О приложении" subtitle="Версия и юридические документы" />
      </div>

      {/* ═══ ACTION ZONE ═══
          Hidden for staff-only roles (SUPPORT/FINANCE) — otherwise we'd
          render an orphaned «Действия» header above an empty body. */}
      {hasActionItems && (
        <>
          <SectionHeader>Действия</SectionHeader>
          <div className="space-y-3">
            {isMaster && (
              <NavCard
                href="/master/dashboard"
                icon={LayoutDashboard}
                title="Кабинет мастера"
                subtitle="Управление записями и профилем"
              />
            )}
            {isClient && (
              <CrossDomainLink targetCtx="master" path="/auth" className="block">
                <Card padding="none" className="px-5 py-4 flex-row items-center justify-between transition-all duration-200 hover:shadow-[var(--shadow-lifted)] cursor-pointer">
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-gold">
                      <Briefcase size={18} className="text-accent" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-foreground">Стать мастером</p>
                      <p className="text-xs text-text-muted">Создать профиль и принимать клиентов</p>
                    </div>
                  </div>
                  <ChevronRight size={16} className="text-text-muted" />
                </Card>
              </CrossDomainLink>
            )}
            {/* Stage 2: «Выйти со всех устройств» здесь */}
          </div>
        </>
      )}

      {/* ═══ LOGOUT (current device) + Logout others (Stage 2) ═══ */}
      <div className="mt-6 space-y-3">
        <LogoutOthersButton />
        <button
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-full border border-state-error/20 py-3 text-sm font-medium text-state-error transition-colors hover:bg-state-error/5"
        >
          <LogOut size={16} />
          Выйти
        </button>
      </div>

    </div>
  )
}

/**
 * Stage 2: «Завершить все остальные сеансы» — revokes every RT except the
 * one tied to the current session. The current session keeps working
 * (Airbnb / Yandex pattern, user-decision in plan). Hidden when there are
 * no other sessions to revoke — no need to surface a no-op button.
 */
function LogoutOthersButton() {
  const sessions = useSessions()
  const revokeOther = useRevokeOtherSessions()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const list = sessions.data ?? []
  const otherCount = list.filter((s) => !s.current).length
  if (otherCount === 0) return null
  const countWord = pluralRu(otherCount, 'сеанс', 'сеанса', 'сеансов')
  return (
    <>
      <button
        type="button"
        data-testid="profile-logout-others"
        disabled={revokeOther.isPending}
        onClick={() => setConfirmOpen(true)}
        className="flex w-full items-center justify-center gap-2 rounded-full border border-border-interactive py-3 text-sm font-medium text-foreground transition-colors hover:bg-surface-tinted disabled:opacity-50"
      >
        <LogOut size={16} />
        {revokeOther.isPending ? 'Завершаем…' : `Выйти с других устройств (${otherCount})`}
      </button>
      <ConfirmDestructiveDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={`Завершить ${otherCount} ${countWord}?`}
        description="Активные сеансы на других устройствах будут отключены в течение 15 минут."
        confirmLabel="Завершить"
        pendingLabel="Завершаем…"
        pending={revokeOther.isPending}
        onConfirm={() => {
          revokeOther.mutate(undefined, { onSuccess: () => setConfirmOpen(false) })
        }}
        testId="profile-logout-others-confirm"
      />
    </>
  )
}

function pluralRu(n: number, one: string, few: string, many: string): string {
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return one
  if (mod10 in { 2: 1, 3: 1, 4: 1 } && !(mod100 in { 12: 1, 13: 1, 14: 1 })) return few
  return many
}
