'use client'

import { use, useRef, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminApi, handleStaffError } from '@/lib/admin-api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { FormError } from '@/components/ui/form-error'
import { Skeleton } from '@/components/ui/skeleton'
import { Card } from '@/components/ui/card'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { ReasonDialog } from '@/components/admin/ReasonDialog'
import { StepUpModal } from '@/components/auth/StepUpModal'
import { useStepUp } from '@/hooks/useStepUp'
import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'
import { toast } from 'sonner'
import { handleMutationError } from '@/lib/handle-mutation-error'
import { useAuthStore } from '@/stores/auth'
import {
  canChangeUserRole,
  canChangeUserStatus,
  canChangePlatformFee,
  canToggleFeatured,
  canViewAnalytics,
  canViewAudit,
  hasPermission,
} from '@/lib/permissions'
import { PayoutSettingsSection } from '@/components/admin/PayoutSettingsSection'
import { UserStatisticsSection } from '@/components/admin/UserStatisticsSection'
import { UserActivitySection } from '@/components/admin/UserActivitySection'
import { RestrictionHistorySection } from '@/components/admin/RestrictionHistorySection'
import { AdminAvatarCard } from '@/components/admin/AdminAvatarCard'
import { MasterProfileAdminSection } from '@/components/admin/MasterProfileAdminSection'
import { MasterSummaryHeader } from '@/components/admin/MasterSummaryHeader'
import { ModerationActionMenu } from '@/components/admin/ModerationActionMenu'
import { UserStatusBadge } from '@/components/admin/UserStatusBadge'
import { canModeratePortfolio } from '@/lib/permissions'
import { isStaffRole } from '@/lib/staff'
import { showCommissionUi, showPayoutUi } from '@/lib/payment-visibility'
import type { ModerationSubject } from '@/lib/moderationActions'
import type { Booking } from '@/types/api'

const ROLES = ['CLIENT', 'MASTER', 'SUPPORT', 'FINANCE', 'ADMIN', 'SUPER_ADMIN'] as const

/**
 * Auth-provider → chip colour, for the identity list.
 *
 * This map used to be keyed by ROLE names while the only call site indexes it
 * with `identity.provider` (EMAIL / PHONE / TELEGRAM / GOOGLE / APPLE), so every
 * lookup silently fell through to the neutral fallback and the whole table was
 * dead. Providers are categorical — the hue is what tells them apart at a glance.
 */
const PROVIDER_COLORS: Record<string, string> = {
  EMAIL: 'bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300',
  PHONE: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  TELEGRAM: 'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
  GOOGLE: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  APPLE: 'bg-muted text-foreground/70',
}

export default function AdminUserDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const qc = useQueryClient()
  const actor = useAuthStore((s) => s.user)
  const actorRole = actor?.role ?? ''

  const [pendingRole, setPendingRole] = useState<string | null>(null)
  const [feeReasonOpen, setFeeReasonOpen] = useState(false)
  // Role + status changes are step-up-gated on the backend (Phase 2a). Re-auth runs AFTER the
  // reason dialog so the audit reason is captured first, then the marker is planted, then the mutation.
  const stepUp = useStepUp()
  const [stepUpLabel, setStepUpLabel] = useState<string>()

  const { data: user, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'user', id],
    queryFn: () => adminApi.getUser(id).then((r) => r.data.data!),
  })

  const changeRole = useMutation({
    mutationFn: ({ role, reason }: { role: string; reason: string }) =>
      adminApi.changeRole(id, role, reason),
    onSuccess: (res) => {
      qc.setQueryData(['admin', 'user', id], res.data.data!)
      qc.invalidateQueries({ queryKey: ['admin', 'users'] })
      toast.success('Роль обновлена')
      setPendingRole(null)
    },
    onError: (err) => { handleStaffError(err); setPendingRole(null) },
  })

  const deleteUserAvatar = useMutation({
    mutationFn: (reason: string) => adminApi.deleteUserAvatar(id, reason),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin', 'user', id] }); toast.success('Аватар удалён') },
    onError: handleStaffError,
  })

  const requestVerify = useMutation({
    mutationFn: (channel: 'EMAIL' | 'PHONE') => adminApi.requestVerification(id, channel),
    onSuccess: () => toast.success('Запрос на подтверждение отправлен'),
    onError: handleStaffError,
  })

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Card variant="flat" padding="lg" className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-5 w-full" />)}
        </Card>
      </div>
    )
  }

  if (isError && !user) return <QueryErrorCard onRetry={() => void refetch()} />

  if (!user) return <p className="text-text-muted">Пользователь не найден</p>

  const isSelf = actor?.id === user.id
  const canGrantStaff = actorRole === 'SUPER_ADMIN'

  // Consolidated moderation/account actions — one bar, all state-valid actions.
  const moderationSubject: ModerationSubject = {
    role: user.role,
    accountStatus: user.status,
    moderationStatus: user.masterProfile?.moderationStatus ?? null,
    isSelf,
    perms: actorRole,
  }

  const visibleRoles = ROLES.filter((r) => {
    if (!canGrantStaff && isStaffRole(r)) return false
    return true
  })

  return (
    <div className="space-y-6 max-w-2xl">
      <Link href="/admin/users" className="flex items-center gap-1 text-sm text-text-muted hover:text-foreground w-fit">
        <ChevronLeft size={16} /> Пользователи
      </Link>

      <h1 className="text-2xl font-bold">Пользователь</h1>

      {/* Master quick-summary at the top — avatar, status, city, completeness,
          public-profile link. Surfaced above the account info so a moderator
          immediately sees the master (not the empty account avatar). */}
      {user.role === 'MASTER' && user.masterProfile && (
        <MasterSummaryHeader profile={user.masterProfile} masterId={user.masterProfile.id} />
      )}

      {/* Consolidated moderation + account action bar */}
      <ModerationActionMenu
        subject={moderationSubject}
        userId={user.id}
        masterId={user.masterProfile?.id}
        variant="full"
      />

      {/* Info */}
      <Card variant="flat" padding="none" className="divide-y">
        <Row label="ID" value={<span className="font-mono text-sm">{user.id}</span>} />
        <Row
          label="Статус аккаунта"
          value={<UserStatusBadge status={user.status} moderationStatus={user.masterProfile?.moderationStatus} />}
        />
        <Row
          label="Идентификаторы"
          value={
            <div className="space-y-1">
              {user.identifiers.map((i) => {
                const needsVerify = (i.provider === 'EMAIL' || i.provider === 'PHONE') && !i.verified
                return (
                  <div key={i.provider} className="flex items-center gap-2">
                    <span className={`rounded-md px-1.5 py-0.5 text-xs font-medium ${PROVIDER_COLORS[i.provider] ?? 'bg-muted text-foreground/60'}`}>
                      {i.provider}
                    </span>
                    <span className="text-sm">{i.value}</span>
                    {i.verified ? (
                      <span className="text-xs text-state-success">✓</span>
                    ) : needsVerify ? (
                      <>
                        <span className="rounded px-1 text-xs font-medium bg-state-warning/15 text-state-warning">не подтверждён</span>
                        {canChangeUserStatus(actorRole) && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-xs"
                            disabled={requestVerify.isPending}
                            onClick={() => requestVerify.mutate(i.provider as 'EMAIL' | 'PHONE')}
                          >
                            Подтвердить
                          </Button>
                        )}
                      </>
                    ) : null}
                  </div>
                )
              })}
              {user.identifiers.length === 0 && <span className="text-text-muted text-sm">—</span>}
            </div>
          }
        />
        <Row label="Telegram Chat ID" value={user.telegramClientChatId?.toString() ?? '—'} />
        <Row
          label="Дата регистрации"
          value={new Date(user.createdAt).toLocaleString('ru-RU')}
        />
      </Card>

      {/* Account avatar (any user) — show + delete with reason. */}
      <AdminAvatarCard
        title="Аватар аккаунта"
        avatarUrl={user.avatarUrl}
        canDelete={canModeratePortfolio(actorRole)}
        isPending={deleteUserAvatar.isPending}
        onDelete={(reason) => deleteUserAvatar.mutate(reason)}
      />

      {/* Change role */}
      {canChangeUserRole(actorRole) && !isSelf && (
        <Card variant="flat" className="space-y-3">
          <p className="font-semibold">Роль: <span className="text-primary">{user.role}</span></p>
          <div className="flex flex-wrap gap-2">
            {visibleRoles.map((r) => (
              <Button
                key={r}
                variant={user.role === r ? 'default' : 'outline'}
                size="sm"
                className="rounded-xl"
                disabled={
                  user.role === r ||
                  changeRole.isPending ||
                  (user.role === 'SUPER_ADMIN' && actorRole !== 'SUPER_ADMIN')
                }
                onClick={() => setPendingRole(r)}
              >
                {r}
              </Button>
            ))}
          </div>
        </Card>
      )}

      {/* Active sessions (Phase 2b) — only when the actor outranks the target (mirrors the backend
          hierarchy guard; backend also enforces it). */}
      {canChangeUserStatus(actorRole) && !isSelf && sessionRank(actorRole) > sessionRank(user.role) && (
        <SessionsAdminSection userId={id} />
      )}

      {/* Time-bound role (Phase 3b) — SUPER_ADMIN sets/clears an expiry on a non-super staff grant. */}
      {actorRole === 'SUPER_ADMIN' && !isSelf && isStaffRole(user.role) && user.role !== 'SUPER_ADMIN' && (
        <RoleExpirySection
          userId={id}
          currentExpiry={user.roleExpiresAt ?? null}
        />
      )}

      {/* Featured toggle — only for masters with a profile */}
      {canToggleFeatured(actorRole) && user.role === 'MASTER' && user.masterProfileId && (
        <FeaturedSection masterProfileId={user.masterProfileId} featured={user.featured ?? false} />
      )}

      {/* Platform fee — only for masters; hidden in Offline Settlement Mode. */}
      {showCommissionUi() && canChangePlatformFee(actorRole) && user.role === 'MASTER' && (
        <PlatformFeeSection
          userId={id}
          currentFee={user.platformFeePercent ?? 0}
          currentPromoEndsAt={user.feePromotionEndsAt ?? null}
          feeReasonOpen={feeReasonOpen}
          setFeeReasonOpen={setFeeReasonOpen}
        />
      )}

      {/* Payout settings — only for masters with verify permission; hidden in
          Offline Settlement Mode. */}
      {showPayoutUi() && hasPermission(actorRole, 'VERIFY_PAYOUT_SETTINGS') && user.role === 'MASTER' && (
        <PayoutSettingsSection masterId={user.id} actorRole={actorRole} />
      )}

      {/* Unified master profile — avatar / moderation / address / portfolio.
          Replaces the standalone /portfolio + /master-addresses tabs. */}
      {user.role === 'MASTER' && user.masterProfile && (
        <MasterProfileAdminSection
          userId={user.id}
          masterId={user.masterProfile.id}
          profile={user.masterProfile}
          canModerate={canModeratePortfolio(actorRole)}
        />
      )}

      {/* Co-located master bookings — upcoming records next to the moderation controls. */}
      {user.role === 'MASTER' && user.masterProfile && hasPermission(actorRole, 'VIEW_BOOKINGS_ADMIN') && (
        <MasterBookingsSection masterId={user.masterProfile.id} />
      )}

      {/* Role change dialog */}
      <ReasonDialog
        open={pendingRole !== null}
        onOpenChange={(v) => { if (!v) setPendingRole(null) }}
        title={`Сменить роль на ${pendingRole}`}
        description="Укажите причину смены роли. Это действие будет записано в аудит."
        actionLabel="Сменить роль"
        actionVariant="destructive"
        isPending={changeRole.isPending}
        onConfirm={(reason) => {
          const role = pendingRole
          if (!role) return
          setPendingRole(null)
          setStepUpLabel(`Сменить роль на ${role}`)
          stepUp.runWithStepUp(() => changeRole.mutateAsync({ role, reason }))
        }}
      />

      <RestrictionHistorySection userId={user.id} />

      {canViewAnalytics(actorRole) && <UserStatisticsSection userId={user.id} />}

      {canViewAudit(actorRole) && <UserActivitySection userId={user.id} />}

      <StepUpModal
        open={stepUp.modalOpen}
        onOpenChange={stepUp.setModalOpen}
        onPassed={stepUp.handlePassed}
        actionLabel={stepUpLabel}
      />
    </div>
  )
}

function PlatformFeeSection({
  userId,
  currentFee,
  currentPromoEndsAt,
  feeReasonOpen,
  setFeeReasonOpen,
}: {
  userId: string
  currentFee: number
  currentPromoEndsAt: string | null
  feeReasonOpen: boolean
  setFeeReasonOpen: (v: boolean) => void
}) {
  const [fee, setFee] = useState(String(currentFee))
  // datetime-local needs «yyyy-MM-ddTHH:mm» (no seconds, no timezone) — slice the ISO.
  const [promo, setPromo] = useState(
    currentPromoEndsAt ? new Date(currentPromoEndsAt).toISOString().slice(0, 16) : '',
  )
  const [promoReasonOpen, setPromoReasonOpen] = useState(false)
  // Stash the next promo value at the moment the dialog opens so concurrent
  // typing in the input can't race with the audit log entry.
  const pendingPromoRef = useRef<string | null>(null)
  const qc = useQueryClient()

  const changeFee = useMutation({
    mutationFn: ({ value, reason }: { value: number; reason: string }) =>
      adminApi.changePlatformFee(userId, value, reason),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'user', userId] })
      toast.success('Комиссия обновлена')
      setFeeReasonOpen(false)
    },
    onError: (err) => { handleStaffError(err); setFeeReasonOpen(false) },
  })

  const changePromo = useMutation({
    mutationFn: ({ value, reason }: { value: string | null; reason: string }) =>
      adminApi.changeFeePromotion(userId, value, reason),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'user', userId] })
      toast.success('Промо-период обновлён')
      setPromoReasonOpen(false)
    },
    onError: (err) => { handleStaffError(err); setPromoReasonOpen(false) },
  })

  const numericFee = parseFloat(fee)
  const isValid = !isNaN(numericFee) && numericFee >= 0 && numericFee <= 100
  const isChanged = isValid && numericFee !== currentFee

  // Effective fee = 0% while promo is in the future, else currentFee.
  // Local derivation (not status.effectivePercent from the server) so the
  // readout reflects the user's latest unsaved input rather than the
  // last-fetched server state — admins want immediate feedback while typing.
  //
  // Direct Date.now() in the render body is a deliberate choice over a
  // mount-time useState snapshot: an admin holding the page open across the
  // promo deadline would otherwise see a stale "0% (промо)" readout. The
  // react-hooks/purity rule flags this as impure, but the component does not
  // depend on identity stability for memoization here — the value is read
  // straight into JSX. Disable inline.
  // eslint-disable-next-line react-hooks/purity
  const promoActive = currentPromoEndsAt != null && Date.parse(currentPromoEndsAt) > Date.now()
  const effective = promoActive ? 0 : currentFee
  const promoEndDisplay = currentPromoEndsAt
    ? new Date(currentPromoEndsAt).toLocaleString('ru-RU', { dateStyle: 'long', timeStyle: 'short' })
    : null

  const openPromoDialog = (next: string | null) => {
    pendingPromoRef.current = next
    setPromoReasonOpen(true)
  }

  const handleExtend90 = () => {
    // Event handler — Date.now() is fine here (not render-time).
    const baseMs = currentPromoEndsAt && Date.parse(currentPromoEndsAt) > Date.now()
      ? Date.parse(currentPromoEndsAt)
      : Date.now()
    openPromoDialog(new Date(baseMs + 90 * 24 * 60 * 60 * 1000).toISOString())
  }

  const handleSetExact = () => {
    if (!promo) return
    // datetime-local is local-tz; convert to UTC ISO for the wire.
    openPromoDialog(new Date(promo).toISOString())
  }

  return (
    <>
      <Card variant="flat" className="space-y-4">
        <div className="space-y-3">
          <p className="font-semibold">Комиссия платформы</p>
          <div className="flex items-center gap-3">
            <Input
              type="number" inputMode="numeric"
              min={0}
              max={100}
              step={0.01}
              value={fee}
              onChange={(e) => setFee(e.target.value)}
              className="w-28 rounded-xl"
              placeholder="0"
              aria-label="Комиссия платформы, %"
              error={!isValid && fee !== ''}
              errorId="admin-user-fee-error"
            />
            <span className="text-sm text-text-muted">%</span>
            <Button
              size="sm"
              className="rounded-xl"
              disabled={!isChanged || changeFee.isPending}
              onClick={() => setFeeReasonOpen(true)}
            >
              Сохранить
            </Button>
          </div>
          {/* announce={false}: re-validated on every keystroke. */}
          <FormError id="admin-user-fee-error" announce={false} className="text-xs">
            {!isValid && fee !== '' ? 'Значение от 0 до 100' : null}
          </FormError>
          <p className="text-xs text-text-muted">
            Эффективная ставка сейчас:{' '}
            <span className="font-medium text-foreground">
              {effective}%{promoActive ? ' (0% промо)' : ''}
            </span>
          </p>
        </div>

        <div className="space-y-3 border-t pt-4">
          <div>
            <p className="font-semibold">Промо-период (0% комиссии)</p>
            <p className="text-xs text-text-muted">
              {promoEndDisplay
                ? `Текущий дедлайн: ${promoEndDisplay}`
                : 'Промо не активен. Founding-мастера: оставьте пустым и поставьте комиссию 0%.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              type="datetime-local"
              value={promo}
              onChange={(e) => setPromo(e.target.value)}
              className="w-56 rounded-xl"
            />
            <Button
              size="sm"
              variant="outline"
              className="rounded-xl"
              disabled={!promo || changePromo.isPending}
              onClick={handleSetExact}
            >
              Установить
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="rounded-xl"
              disabled={changePromo.isPending}
              onClick={handleExtend90}
            >
              + 90 дней
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="rounded-xl text-state-error"
              disabled={!currentPromoEndsAt || changePromo.isPending}
              onClick={() => openPromoDialog(null)}
            >
              Снять
            </Button>
          </div>
        </div>
      </Card>
      <ReasonDialog
        open={feeReasonOpen}
        onOpenChange={setFeeReasonOpen}
        title="Изменить комиссию"
        description="Укажите причину изменения комиссии. Это действие будет записано в аудит."
        actionLabel="Сохранить"
        isPending={changeFee.isPending}
        onConfirm={(reason) => {
          setFeeReasonOpen(false)
          changeFee.mutateAsync({ value: numericFee, reason })
        }}
      />
      <ReasonDialog
        open={promoReasonOpen}
        onOpenChange={setPromoReasonOpen}
        title="Изменить промо-период"
        description="Укажите причину изменения промо. Это действие будет записано в аудит."
        actionLabel="Подтвердить"
        isPending={changePromo.isPending}
        onConfirm={(reason) => {
          const value = pendingPromoRef.current
          setPromoReasonOpen(false)
          changePromo.mutateAsync({ value, reason })
        }}
      />
    </>
  )
}

// Mirrors the backend role hierarchy (AdminUserCommandService.roleRank) so the UI only offers
// session management when the actor strictly outranks the target. The backend re-enforces it.
const SESSION_RANK: Record<string, number> = {
  SUPER_ADMIN: 4, ADMIN: 3, FINANCE: 3, SUPPORT: 2, CLIENT: 1, MASTER: 1,
}
function sessionRank(role: string): number {
  return SESSION_RANK[role] ?? 0
}

function SessionsAdminSection({ userId }: { userId: string }) {
  const qc = useQueryClient()
  const stepUp = useStepUp()
  // rowId of the session to revoke, or 'ALL' for revoke-all.
  const [revokeFor, setRevokeFor] = useState<string | null>(null)

  const { data: sessions, isLoading } = useQuery({
    queryKey: ['admin', 'user', userId, 'sessions'],
    queryFn: () => adminApi.listUserSessions(userId).then((r) => r.data.data ?? []),
  })
  const invalidate = () => qc.invalidateQueries({ queryKey: ['admin', 'user', userId, 'sessions'] })

  const revokeOne = useMutation({
    mutationFn: ({ rowId, reason }: { rowId: string; reason: string }) => adminApi.revokeUserSession(userId, rowId, reason),
    onSuccess: () => { toast.success('Сессия завершена'); invalidate() },
    onError: handleStaffError,
  })
  const revokeAll = useMutation({
    mutationFn: (reason: string) => adminApi.revokeAllUserSessions(userId, reason),
    onSuccess: (res) => { toast.success(`Завершено сессий: ${res.data.data?.revokedCount ?? 0}`); invalidate() },
    onError: handleStaffError,
  })

  return (
    <Card variant="flat" className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="font-semibold">Активные сессии</p>
        {(sessions?.length ?? 0) > 0 && (
          <Button variant="ghost" size="sm" className="text-state-error" onClick={() => setRevokeFor('ALL')}>
            Завершить все
          </Button>
        )}
      </div>
      {isLoading ? (
        <p className="text-sm text-text-muted">Загрузка…</p>
      ) : (sessions?.length ?? 0) === 0 ? (
        <p className="text-sm text-text-muted">Нет активных сессий</p>
      ) : (
        sessions!.map((s) => (
          <div key={s.id} className="flex items-center justify-between gap-3 border-t pt-2 first:border-t-0 first:pt-0">
            <div className="min-w-0 text-sm">
              <div className="truncate">{s.userAgent ?? 'Неизвестное устройство'}</div>
              <div className="text-xs text-text-muted">
                {s.ipPrefix ?? '—'} · {new Date(s.lastUsedAt ?? s.createdAt).toLocaleString('ru-RU')}
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => setRevokeFor(s.id)} disabled={revokeOne.isPending}>
              Завершить
            </Button>
          </div>
        ))
      )}

      <ReasonDialog
        open={revokeFor !== null}
        onOpenChange={(v) => { if (!v) setRevokeFor(null) }}
        title={revokeFor === 'ALL' ? 'Завершить все сессии' : 'Завершить сессию'}
        description="Пользователю придётся войти заново. Действие записывается в аудит."
        actionLabel="Завершить"
        actionVariant="destructive"
        isPending={revokeOne.isPending || revokeAll.isPending}
        onConfirm={(reason) => {
          const target = revokeFor
          if (!target) return
          setRevokeFor(null)
          stepUp.runWithStepUp(() =>
            target === 'ALL' ? revokeAll.mutateAsync(reason) : revokeOne.mutateAsync({ rowId: target, reason }),
          )
        }}
      />
      <StepUpModal
        open={stepUp.modalOpen}
        onOpenChange={stepUp.setModalOpen}
        onPassed={stepUp.handlePassed}
        actionLabel="Управление сессиями"
      />
    </Card>
  )
}

function RoleExpirySection({ userId, currentExpiry }: { userId: string; currentExpiry: string | null }) {
  const qc = useQueryClient()
  const [when, setWhen] = useState(currentExpiry ? new Date(currentExpiry).toISOString().slice(0, 16) : '')
  const [pending, setPending] = useState<{ value: string | null } | null>(null)

  const mutate = useMutation({
    mutationFn: ({ value, reason }: { value: string | null; reason: string }) => adminApi.setRoleExpiry(userId, value, reason),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'user', userId] })
      toast.success('Срок действия роли обновлён')
    },
    onError: handleStaffError,
  })

  return (
    <Card variant="flat" className="space-y-3">
      <p className="font-semibold">Срок действия роли</p>
      <p className="text-xs text-text-muted">
        {currentExpiry
          ? `Доступ истекает: ${new Date(currentExpiry).toLocaleString('ru-RU')} — затем роль автоматически понизится до CLIENT.`
          : 'Бессрочно. Можно задать дату — по её наступлении роль автоматически понизится до CLIENT.'}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} className="w-56 rounded-xl" />
        <Button size="sm" className="rounded-xl" disabled={!when || mutate.isPending}
          onClick={() => setPending({ value: new Date(when).toISOString() })}>
          Установить
        </Button>
        <Button size="sm" variant="ghost" className="rounded-xl text-state-error" disabled={!currentExpiry || mutate.isPending}
          onClick={() => setPending({ value: null })}>
          Снять срок
        </Button>
      </div>
      <ReasonDialog
        open={pending !== null}
        onOpenChange={(v) => { if (!v) setPending(null) }}
        title={pending?.value === null ? 'Снять срок действия' : 'Установить срок действия'}
        description="Действие записывается в аудит."
        actionLabel="Подтвердить"
        isPending={mutate.isPending}
        onConfirm={(reason) => {
          const p = pending
          if (!p) return
          setPending(null)
          mutate.mutateAsync({ value: p.value, reason })
        }}
      />
    </Card>
  )
}

function FeaturedSection({ masterProfileId, featured }: { masterProfileId: string; featured: boolean }) {
  const qc = useQueryClient()

  const toggle = useMutation({
    mutationFn: (value: boolean) => adminApi.toggleFeatured(masterProfileId, value),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'user'] })
      qc.invalidateQueries({ queryKey: ['admin', 'users'] })
      toast.success(featured ? 'Мастер убран из рекомендованных' : 'Мастер добавлен в рекомендованные')
    },
    onError: (err) => handleMutationError(err),
  })

  return (
    <Card variant="flat" className="space-y-3" data-testid="featured-section">
      <p className="font-semibold">Рекомендация</p>
      <div className="flex flex-wrap gap-2">
        <Button
          variant={featured ? 'default' : 'outline'}
          size="sm"
          className="rounded-xl"
          disabled={featured || toggle.isPending}
          onClick={() => toggle.mutate(true)}
        >
          Рекомендуем
        </Button>
        <Button
          variant={!featured ? 'default' : 'outline'}
          size="sm"
          className="rounded-xl"
          disabled={!featured || toggle.isPending}
          onClick={() => toggle.mutate(false)}
        >
          Обычный
        </Button>
      </div>
    </Card>
  )
}

const BOOKING_STATUS_META: Record<string, { label: string; className: string }> = {
  PENDING:        { label: 'Ожидает',       className: 'bg-state-warning/10 text-state-warning' },
  CONFIRMED:      { label: 'Подтверждена',  className: 'bg-state-success/10 text-state-success' },
  CLIENT_ARRIVED: { label: 'Клиент пришёл', className: 'bg-state-info/10 text-state-info' },
  COMPLETED:      { label: 'Завершена',     className: 'bg-muted text-foreground/60' },
  CANCELLED:      { label: 'Отменена',      className: 'bg-state-error/10 text-state-error' },
  NO_SHOW:        { label: 'Неявка',        className: 'bg-state-error/10 text-state-error' },
}

function MasterBookingsSection({ masterId }: { masterId: string }) {
  const { data: bookings, isLoading } = useQuery({
    queryKey: ['admin', 'bookings', 'master', masterId],
    queryFn: () => adminApi.bookingsByMaster(masterId).then((r) => r.data.data ?? []),
  })

  // Upcoming first: future, non-cancelled records the operator most likely acts on.
  // Direct Date.now() at render is intentional (freshness across an open page); the
  // list is read straight into JSX with no memo identity dependency.
  // eslint-disable-next-line react-hooks/purity
  const nowMs = Date.now()
  const upcoming = ((bookings ?? []) as Booking[])
    .filter((b) => b.status !== 'CANCELLED' && new Date(b.startsAt).getTime() >= nowMs)
    .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime())

  return (
    <Card variant="flat" className="space-y-3">
      <p className="font-semibold">Записи мастера</p>
      {isLoading ? (
        <p className="text-sm text-text-muted">Загрузка…</p>
      ) : upcoming.length === 0 ? (
        <p className="text-sm text-text-muted">Нет предстоящих записей</p>
      ) : (
        <div className="divide-y">
          {upcoming.map((b) => {
            const meta = BOOKING_STATUS_META[b.status] ?? { label: b.status, className: 'bg-muted text-foreground/60' }
            return (
              <div key={b.id} className="flex items-center justify-between gap-3 py-2 first:pt-0">
                <div className="min-w-0 text-sm">
                  <div className="truncate font-medium">{b.client?.name ?? b.serviceTitle ?? 'Клиент'}</div>
                  <div className="text-xs text-text-muted">
                    {new Date(b.startsAt).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })}
                    {b.serviceTitle ? ` · ${b.serviceTitle}` : ''}
                  </div>
                </div>
                <span className={`shrink-0 rounded-lg px-2 py-0.5 text-xs font-medium ${meta.className}`}>
                  {meta.label}
                </span>
              </div>
            )
          })}
        </div>
      )}
    </Card>
  )
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 px-5 py-4">
      <span className="text-sm text-text-muted shrink-0 w-40">{label}</span>
      <div className="text-sm text-right flex-1">{value}</div>
    </div>
  )
}
