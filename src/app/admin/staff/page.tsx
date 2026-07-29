'use client'

import { useState, type ElementType } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import { adminApi, handleStaffError, ADMIN_PAGE_SIZE, type StaffEntry, type StaffRoleGrant } from '@/lib/admin-api'
import type { AdminUserDetail } from '@/types/admin'
import { Input } from '@/components/ui/input'
import { FormError } from '@/components/ui/form-error'
import { Button } from '@/components/ui/button'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { ReasonDialog } from '@/components/admin/ReasonDialog'
import { UserStatusBadge } from '@/components/admin/UserStatusBadge'
import { PersonIdentity } from '@/components/admin/PersonIdentity'
import { searchHaystack } from '@/lib/adminIdentity'
import { StepUpModal } from '@/components/auth/StepUpModal'
import { useStepUp } from '@/hooks/useStepUp'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { PageHeader } from '@/components/layout/PageHeader'
import { useAuthStore } from '@/stores/auth'
import { isSuperAdmin } from '@/lib/staff'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'
import { isValidEmail, normalizeEmail } from '@/lib/email'
import { ShieldCheck, Trash2, Send, Users, UserCog, Scissors, KeyRound, Mail, Lock, Unlock, Ban, ScrollText, Search } from 'lucide-react'

type Tab = 'admins' | 'supports' | 'users' | 'masters'

export default function AdminStaffPage() {
  const actorRole = useAuthStore((s) => s.user?.role ?? '')
  const actorId = useAuthStore((s) => s.user?.id ?? '')
  const superAdmin = isSuperAdmin(actorRole)
  const [tab, setTab] = useState<Tab>(superAdmin ? 'admins' : 'supports')

  const allTabs: { key: Tab; label: string; icon: ElementType; show: boolean }[] = [
    { key: 'admins', label: 'Админы', icon: ShieldCheck, show: superAdmin },
    { key: 'supports', label: 'Саппорты', icon: UserCog, show: true },
    { key: 'users', label: 'Пользователи', icon: Users, show: true },
    { key: 'masters', label: 'Мастера', icon: Scissors, show: true },
  ]
  const tabs = allTabs.filter((t) => t.show)

  return (
    <div className="space-y-5">
      <PageHeader title="Сотрудники и аккаунты" description="Приглашения, роли и блокировки аккаунтов" />

      <div className="flex flex-wrap gap-1 rounded-xl bg-surface-tinted p-1">
        {tabs.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={cn(
              'flex flex-1 items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-medium',
              tab === key ? 'bg-card text-foreground shadow-sm' : 'text-text-muted hover:text-foreground',
            )}
          >
            <Icon size={15} />
            {label}
          </button>
        ))}
      </div>

      {tab === 'admins' && superAdmin && <PendingGrantsSection />}
      {tab === 'admins' && superAdmin && <StaffTab staffRole="ADMIN" actorId={actorId} superAdmin={superAdmin} />}
      {tab === 'supports' && <StaffTab staffRole="SUPPORT" actorId={actorId} superAdmin={superAdmin} />}
      {tab === 'users' && <AccountsTab accountRole="CLIENT" actorId={actorId} />}
      {tab === 'masters' && <AccountsTab accountRole="MASTER" actorId={actorId} />}
    </div>
  )
}

/** Phase 3a — dual-control approval queue (SUPER_ADMIN only, «Админы» tab). Hidden when empty. */
function PendingGrantsSection() {
  const qc = useQueryClient()
  const stepUp = useStepUp()
  const [action, setAction] = useState<{ id: string; kind: 'approve' | 'reject' } | null>(null)

  const { data: grants } = useQuery({
    queryKey: ['admin', 'pending-grants'],
    queryFn: () => adminApi.listPendingGrants().then((r) => r.data.data ?? []),
  })
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['admin', 'pending-grants'] })
    qc.invalidateQueries({ queryKey: ['admin', 'staff'] })
  }
  const approve = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => adminApi.approveGrant(id, reason),
    onSuccess: () => { toast.success('Повышение применено'); invalidate() },
    onError: handleStaffError,
  })
  const reject = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => adminApi.rejectGrant(id, reason),
    onSuccess: () => { toast.success('Запрос отклонён'); invalidate() },
    onError: handleStaffError,
  })

  if (!grants || grants.length === 0) return null
  return (
    <div className="space-y-2 rounded-xl border border-state-warning/30 bg-state-warning/10 p-4">
      <div className="text-sm font-medium text-foreground">
        Запросы на повышение — нужно одобрение второго SUPER_ADMIN
      </div>
      {grants.map((g: StaffRoleGrant) => (
        <div key={g.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border-rest bg-card p-3">
          <div className="min-w-0 text-sm">
            <div className="truncate"><span className="font-medium">{g.requestedRole}</span> для {g.targetEmail ?? g.targetUserId}</div>
            <div className="text-xs text-text-muted">Запросил: {g.requestedByEmail ?? '—'}</div>
          </div>
          <div className="flex gap-2">
            <Button size="sm" onClick={() => setAction({ id: g.id, kind: 'approve' })} disabled={approve.isPending}>Одобрить</Button>
            <Button size="sm" variant="outline" className="text-state-error" onClick={() => setAction({ id: g.id, kind: 'reject' })} disabled={reject.isPending}>Отклонить</Button>
          </div>
        </div>
      ))}
      <ReasonDialog
        open={action !== null}
        onOpenChange={(v) => { if (!v) setAction(null) }}
        title={action?.kind === 'approve' ? 'Одобрить повышение' : 'Отклонить запрос'}
        description="Действие записывается в аудит. Самоодобрение запрещено."
        actionLabel={action?.kind === 'approve' ? 'Одобрить' : 'Отклонить'}
        actionVariant={action?.kind === 'reject' ? 'destructive' : 'default'}
        isPending={approve.isPending || reject.isPending}
        onConfirm={(reason) => {
          const a = action
          if (!a) return
          setAction(null)
          stepUp.runWithStepUp(() =>
            a.kind === 'approve' ? approve.mutateAsync({ id: a.id, reason }) : reject.mutateAsync({ id: a.id, reason }),
          )
        }}
      />
      <StepUpModal open={stepUp.modalOpen} onOpenChange={stepUp.setModalOpen} onPassed={stepUp.handlePassed} actionLabel="Подтверждение действия" />
    </div>
  )
}

/** Freeze (suspend) / unblock (activate) / ban — shared status actions; backend logs + revokes sessions. */
function StatusButtons({ userId, status, disabled, invalidate }: {
  userId: string; status: string; disabled?: boolean; invalidate: () => void
}) {
  const [dialog, setDialog] = useState<null | { to: string; label: string; variant: 'default' | 'destructive' }>(null)
  const [stepUpLabel, setStepUpLabel] = useState<string>()
  const stepUp = useStepUp()
  const mut = useMutation({
    mutationFn: ({ to, reason }: { to: string; reason: string }) => adminApi.changeStatus(userId, to, reason),
    onSuccess: () => { toast.success('Статус обновлён'); setDialog(null); invalidate() },
    onError: handleStaffError,
  })
  // Only ACTIVE/SUSPENDED/BANNED are togglable here. PENDING_DELETION/DELETED are lifecycle
  // states handled elsewhere — offering Unblock/Ban on them would push a wrong (or account-
  // resurrecting) transition to the backend, so render no status controls.
  const MANAGEABLE = ['ACTIVE', 'SUSPENDED', 'BANNED']
  if (disabled || !MANAGEABLE.includes(status)) return null
  return (
    <>
      {status === 'ACTIVE' && (
        <Button variant="outline" size="sm" title="Заморозить"
          onClick={() => setDialog({ to: 'SUSPENDED', label: 'Заморозить', variant: 'default' })}>
          <Lock size={14} />
        </Button>
      )}
      {status !== 'ACTIVE' && (
        <Button variant="outline" size="sm" title="Разблокировать"
          onClick={() => setDialog({ to: 'ACTIVE', label: 'Разблокировать', variant: 'default' })}>
          <Unlock size={14} />
        </Button>
      )}
      {status !== 'BANNED' && (
        <Button variant="outline" size="sm" title="Забанить"
          onClick={() => setDialog({ to: 'BANNED', label: 'Забанить', variant: 'destructive' })}>
          <Ban size={14} />
        </Button>
      )}
      <ReasonDialog
        open={!!dialog}
        onOpenChange={(o) => { if (!o) setDialog(null) }}
        title={dialog?.label ?? ''}
        description="Действие будет записано в аудит. Укажите причину (минимум 5 символов)."
        actionLabel={dialog?.label ?? ''}
        actionVariant={dialog?.variant}
        isPending={mut.isPending}
        onConfirm={(reason) => {
          const d = dialog
          if (!d) return
          setDialog(null)
          setStepUpLabel(d.label)
          stepUp.runWithStepUp(() => mut.mutateAsync({ to: d.to, reason }))
        }}
      />
      <StepUpModal open={stepUp.modalOpen} onOpenChange={stepUp.setModalOpen} onPassed={stepUp.handlePassed} actionLabel={stepUpLabel} />
    </>
  )
}

/** Single-field modal (email / password) built on AlertDialog. */
function FieldDialog({ open, onOpenChange, title, description, label, type, placeholder, actionLabel, isPending, validate, onConfirm, normalize,
}: {
  open: boolean; onOpenChange: (o: boolean) => void; title: string; description: string
  label: string; type: 'email' | 'password'; placeholder?: string; actionLabel: string
  isPending?: boolean; validate: (v: string) => string | null; onConfirm: (v: string) => void
  /** Clean the value on input (email fields pass normalizeEmail — see lib/email). */
  normalize?: (v: string) => string
}) {
  const [value, setValue] = useState('')
  const err = value.length > 0 ? validate(value) : null
  const canSubmit = value.length > 0 && !err && !isPending
  const errorId = 'field-dialog-input-error'
  return (
    <AlertDialog open={open} onOpenChange={(o) => { if (!o) setValue(''); onOpenChange(o) }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <div className="space-y-1.5">
          {/* htmlFor/id gives the real screen-reader association; the lint rule is a known false
              positive on the custom <Input> wrapper (rest of the codebase disables it the same way). */}
          {/* eslint-disable-next-line jsx-a11y/label-has-for */}
          <label htmlFor="field-dialog-input" className="text-sm font-medium text-foreground">{label}</label>
          <Input id="field-dialog-input" type={type} value={value} placeholder={placeholder} onChange={(e) => setValue(normalize ? normalize(e.target.value) : e.target.value)}
            error={err} errorId={errorId} />
          {/* This field re-validates on EVERY keystroke (password policy hints), so the
              message must NOT be an assertive live region — it would interrupt the
              screen-reader user on every character. `announce={false}` drops role="alert";
              the message stays reachable via the input's aria-describedby. */}
          <FormError id={errorId} announce={false} className="text-xs">{err}</FormError>
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={() => setValue('')}>Отмена</AlertDialogCancel>
          <Button disabled={!canSubmit} onClick={() => onConfirm(value.trim())}>{actionLabel}</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

/** Reason-less confirm modal on AlertDialog — replaces native confirm() for
 *  destructive staff actions. These are StepUp-gated and audited server-side, so
 *  no free-text reason is captured (unlike ReasonDialog), but the confirm is now
 *  on-brand, focus-managed and testable. */
function ConfirmDialog({ open, onOpenChange, title, description, actionLabel, actionVariant = 'destructive', isPending, onConfirm }: {
  open: boolean; onOpenChange: (o: boolean) => void; title: string; description: string
  actionLabel: string; actionVariant?: 'default' | 'destructive'; isPending?: boolean; onConfirm: () => void
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Отмена</AlertDialogCancel>
          <Button variant={actionVariant} disabled={isPending} onClick={onConfirm}>{actionLabel}</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

function passwordPolicyError(pw: string): string | null {
  if (pw.length < 12 || pw.length > 128) return 'От 12 до 128 символов'
  if (!/\d/.test(pw) || !/[a-zA-Zа-яА-Я]/.test(pw)) return 'Нужны буквы и цифры'
  if (!/[^a-zA-Zа-яА-Я0-9]/.test(pw)) return 'Нужен хотя бы один спецсимвол'
  return null
}

/** ADMIN/SUPPORT management: invite + list + status + reset/set password + change email + remove. */
function StaffTab({ staffRole: role, actorId, superAdmin }: { staffRole: 'ADMIN' | 'SUPPORT'; actorId: string; superAdmin: boolean }) {
  const qc = useQueryClient()
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  // Blur-gated ("touched") so the explanation appears once the operator leaves the
  // field — not on every keystroke. Keeps role="alert" honest (one announcement).
  const [emailTouched, setEmailTouched] = useState(false)
  const [nameTouched, setNameTouched] = useState(false)
  const [pwFor, setPwFor] = useState<StaffEntry | null>(null)
  const [emailFor, setEmailFor] = useState<StaffEntry | null>(null)
  const stepUp = useStepUp()
  const [stepUpLabel, setStepUpLabel] = useState<string>()

  const [search, setSearch] = useState('')

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'staff'],
    queryFn: () => adminApi.listStaff().then((r) => r.data.data ?? []),
  })
  const allRows: StaffEntry[] = (data ?? []).filter((s) => s.role === role)
  const q = search.trim().toLowerCase()
  const rows: StaffEntry[] = q
    ? allRows.filter((s) => `${s.name ?? ''} ${s.email ?? ''}`.toLowerCase().includes(q))
    : allRows
  const invalidate = () => qc.invalidateQueries({ queryKey: ['admin', 'staff'] })

  const create = useMutation({
    mutationFn: () => adminApi.createStaff(normalizeEmail(email), name.trim(), role),
    onSuccess: () => { toast.success('Приглашение отправлено'); setEmail(''); setName(''); setEmailTouched(false); setNameTouched(false); invalidate() },
    onError: handleStaffError,
  })
  const changeEmail = useMutation({
    mutationFn: ({ id, newEmail }: { id: string; newEmail: string }) => adminApi.changeStaffEmail(id, newEmail),
    onSuccess: () => { toast.success('Почта изменена, приглашение отправлено на новый адрес'); setEmailFor(null); invalidate() },
    onError: handleStaffError,
  })
  const setPassword = useMutation({
    mutationFn: ({ id, password }: { id: string; password: string }) =>
      adminApi.setStaffPassword(id, password, 'Admin set password from staff console'),
    onSuccess: () => { toast.success('Пароль установлен, сессии сброшены'); setPwFor(null); invalidate() },
    onError: handleStaffError,
  })

  const canSubmit = isValidEmail(email) && name.trim().length > 0 && !create.isPending
  // The submit button is disabled until both fields are valid; without a message that
  // reads as a dead end for a screen-reader user, so surface the reason on blur.
  const inviteEmailError = emailTouched && !isValidEmail(email) ? 'Некорректный email' : null
  const inviteNameError = nameTouched && name.trim().length === 0 ? 'Укажите имя' : null

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border-rest p-4">
        <div className="mb-3 text-sm font-medium text-foreground">
          Пригласить {role === 'ADMIN' ? 'администратора' : 'саппорта'}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
          <div className="flex-1 space-y-1.5">
            <Input placeholder="email@qleex.com" type="email" aria-label="Email сотрудника" value={email}
              onChange={(e) => { setEmail(normalizeEmail(e.target.value)); if (emailTouched) setEmailTouched(false) }}
              onBlur={() => setEmailTouched(true)}
              error={inviteEmailError} errorId="staff-invite-email-error" />
            <FormError id="staff-invite-email-error" className="text-xs">{inviteEmailError}</FormError>
          </div>
          <div className="flex-1 space-y-1.5">
            <Input placeholder="Имя" aria-label="Имя сотрудника" value={name}
              onChange={(e) => { setName(e.target.value); if (nameTouched) setNameTouched(false) }}
              onBlur={() => setNameTouched(true)}
              error={inviteNameError} errorId="staff-invite-name-error" />
            <FormError id="staff-invite-name-error" className="text-xs">{inviteNameError}</FormError>
          </div>
          <Button
            onClick={() => {
              setStepUpLabel('Пригласить сотрудника')
              stepUp.runWithStepUp(() => create.mutateAsync())
            }}
            disabled={!canSubmit}
          >
            <Send size={15} className="mr-1.5" /> Пригласить
          </Button>
        </div>
        <p className="mt-2 text-xs text-text-muted">
          На почту придёт ссылка подтверждения и временный пароль (меняется при первом входе).
        </p>
      </div>

      <div className="relative">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Поиск по имени или email…"
          aria-label="Поиск сотрудников"
          className="pl-8 rounded-xl h-9"
        />
      </div>

      {isError ? (
        <QueryErrorCard onRetry={refetch} />
      ) : isLoading ? (
        <div className="text-sm text-text-muted">Загрузка…</div>
      ) : rows.length === 0 ? (
        <div className="text-sm text-text-muted">{q ? 'Ничего не найдено.' : `Пока нет ${role === 'ADMIN' ? 'администраторов' : 'саппортов'}.`}</div>
      ) : (
        <div className="divide-y divide-border-rest rounded-xl border border-border-rest">
          {rows.map((s) => (
            <StaffRow
              key={s.id}
              s={s}
              isSelf={s.id === actorId}
              superAdmin={superAdmin}
              invalidate={invalidate}
              onSetPassword={() => setPwFor(s)}
              onChangeEmail={() => setEmailFor(s)}
            />
          ))}
        </div>
      )}

      <FieldDialog
        key={emailFor?.id ?? 'email-none'}
        open={!!emailFor}
        onOpenChange={(o) => { if (!o) setEmailFor(null) }}
        title="Сменить email"
        description="Сотруднику уйдёт приглашение на новый адрес: ссылка подтверждения + новый временный пароль. Текущие сессии будут сброшены."
        label="Новый email" type="email" placeholder="new@qleex.com" actionLabel="Сменить"
        isPending={changeEmail.isPending}
        normalize={normalizeEmail}
        validate={(v) => (isValidEmail(v) ? null : 'Некорректный email')}
        onConfirm={(v) => {
          const target = emailFor
          if (!target) return
          setEmailFor(null)
          setStepUpLabel('Сменить email сотрудника')
          stepUp.runWithStepUp(() => changeEmail.mutateAsync({ id: target.id, newEmail: v }))
        }}
      />
      <FieldDialog
        key={pwFor?.id ?? 'pw-none'}
        open={!!pwFor}
        onOpenChange={(o) => { if (!o) setPwFor(null) }}
        title="Задать пароль"
        description="Прямая установка пароля. Все сессии сотрудника будут сброшены. Передайте пароль безопасным каналом."
        label="Новый пароль" type="password" actionLabel="Установить"
        isPending={setPassword.isPending}
        validate={passwordPolicyError}
        onConfirm={(v) => {
          const target = pwFor
          if (!target) return
          setPwFor(null)
          setStepUpLabel('Задать пароль сотруднику')
          stepUp.runWithStepUp(() => setPassword.mutateAsync({ id: target.id, password: v }))
        }}
      />
      <StepUpModal open={stepUp.modalOpen} onOpenChange={stepUp.setModalOpen} onPassed={stepUp.handlePassed} actionLabel={stepUpLabel} />
    </div>
  )
}

/** One staff row. Owns its OWN reinvite/remove mutations so an in-flight action on one row
 *  neither freezes other rows nor allows a concurrent double-fire (per-row isolation). */
function StaffRow({ s, isSelf, superAdmin, invalidate, onSetPassword, onChangeEmail }: {
  s: StaffEntry; isSelf: boolean; superAdmin: boolean
  invalidate: () => void; onSetPassword: () => void; onChangeEmail: () => void
}) {
  const stepUp = useStepUp()
  const [stepUpLabel, setStepUpLabel] = useState<string>()
  const [confirmKind, setConfirmKind] = useState<null | 'reset' | 'remove'>(null)
  const reinvite = useMutation({
    mutationFn: () => adminApi.reinviteStaff(s.id),
    onSuccess: () => { toast.success('Новый временный пароль отправлен'); invalidate() },
    onError: handleStaffError,
  })
  const remove = useMutation({
    mutationFn: () => adminApi.removeStaff(s.id),
    onSuccess: () => { toast.success('Сотрудник удалён'); invalidate() },
    onError: handleStaffError,
  })
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 p-3">
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span className="truncate text-sm font-medium text-foreground">{s.name || '—'}</span>
          <span className="truncate text-sm text-text-muted">{s.email}</span>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <UserStatusBadge status={s.status} />
          {s.invitePending && (
            <span className="rounded-full bg-state-warning/10 px-2 py-0.5 text-xs text-state-warning">Не подтверждён</span>
          )}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Link
          href={`/admin/audit?actorId=${s.id}`}
          title="Журнал действий сотрудника"
          className="inline-flex items-center justify-center rounded-md border border-border-rest px-2 py-1.5 text-text-muted hover:text-foreground [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11"
        >
          <ScrollText size={14} />
        </Link>
        {s.invitePending && (
          <Button variant="outline" size="sm"
            onClick={() => {
              setStepUpLabel('Переотправить приглашение')
              stepUp.runWithStepUp(() => reinvite.mutateAsync())
            }}
            disabled={reinvite.isPending}>
            Переотправить
          </Button>
        )}
        {!s.invitePending && (
          <Button variant="outline" size="sm" title="Сбросить пароль (отправить новый)"
            onClick={() => setConfirmKind('reset')}
            disabled={reinvite.isPending}>
            <KeyRound size={14} />
          </Button>
        )}
        {superAdmin && (
          <Button variant="outline" size="sm" title="Задать пароль" onClick={onSetPassword}>
            <Lock size={14} />
          </Button>
        )}
        <Button variant="outline" size="sm" title="Сменить email" onClick={onChangeEmail}>
          <Mail size={14} />
        </Button>
        <StatusButtons userId={s.id} status={s.status} disabled={isSelf} invalidate={invalidate} />
        {!isSelf && (
          <Button variant="outline" size="sm" title="Удалить"
            onClick={() => setConfirmKind('remove')}
            disabled={remove.isPending}>
            <Trash2 size={14} />
          </Button>
        )}
      </div>
      <ConfirmDialog
        open={confirmKind === 'reset'}
        onOpenChange={(o) => { if (!o) setConfirmKind(null) }}
        title="Сбросить пароль"
        description={`Сотруднику ${s.email} будет отправлен новый временный пароль. Текущий перестанет действовать.`}
        actionLabel="Сбросить пароль"
        actionVariant="default"
        isPending={reinvite.isPending}
        onConfirm={() => {
          setConfirmKind(null)
          setStepUpLabel('Сбросить пароль сотрудника')
          stepUp.runWithStepUp(() => reinvite.mutateAsync())
        }}
      />
      <ConfirmDialog
        open={confirmKind === 'remove'}
        onOpenChange={(o) => { if (!o) setConfirmKind(null) }}
        title="Удалить сотрудника"
        description={`${s.email} потеряет доступ к панели. Действие записывается в аудит.`}
        actionLabel="Удалить"
        actionVariant="destructive"
        isPending={remove.isPending}
        onConfirm={() => {
          setConfirmKind(null)
          setStepUpLabel('Удалить сотрудника')
          stepUp.runWithStepUp(() => remove.mutateAsync())
        }}
      />
      <StepUpModal open={stepUp.modalOpen} onOpenChange={stepUp.setModalOpen} onPassed={stepUp.handlePassed} actionLabel={stepUpLabel} />
    </div>
  )
}

const ROLE_LABEL: Record<string, string> = { CLIENT: 'пользователей', MASTER: 'мастеров' }

/** CLIENT/MASTER management: paged list + freeze/unblock/ban + link to full detail. */
function AccountsTab({ accountRole: role, actorId }: { accountRole: 'CLIENT' | 'MASTER'; actorId: string }) {
  const qc = useQueryClient()
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'accounts', role, page],
    queryFn: () => adminApi.listUsers(page, role).then((r) => r.data.data ?? []),
  })
  const allRows = (data ?? []) as AdminUserDetail[]
  const q = search.trim().toLowerCase()
  const rows: AdminUserDetail[] = q ? allRows.filter((u) => searchHaystack(u).includes(q)) : allRows
  const invalidate = () => qc.invalidateQueries({ queryKey: ['admin', 'accounts', role] })

  if (isError) return <QueryErrorCard onRetry={refetch} />

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Поиск по имени, email, телефону… (на этой странице)"
          aria-label="Поиск аккаунтов"
          className="pl-8 rounded-xl h-9"
        />
      </div>

      {isLoading ? (
        <div className="text-sm text-text-muted">Загрузка…</div>
      ) : rows.length === 0 ? (
        <div className="text-sm text-text-muted">{q ? 'Ничего не найдено на этой странице.' : `Нет ${ROLE_LABEL[role]} на этой странице.`}</div>
      ) : (
        <div className="divide-y divide-border-rest rounded-xl border border-border-rest">
          {rows.map((u) => (
            <div key={u.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
              <div className="min-w-0 flex items-center gap-3">
                <PersonIdentity user={u} />
                <UserStatusBadge status={u.status} moderationStatus={u.masterProfile?.moderationStatus} />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusButtons userId={u.id} status={u.status} disabled={u.id === actorId} invalidate={invalidate} />
                <Link href={`/users/${u.id}`}>
                  <Button variant="outline" size="sm">Открыть</Button>
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between">
        <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>
          ← Назад
        </Button>
        <span className="text-sm text-text-muted">Стр. {page + 1}</span>
        <Button variant="outline" size="sm" disabled={allRows.length < ADMIN_PAGE_SIZE} onClick={() => setPage((p) => p + 1)}>
          Вперёд →
        </Button>
      </div>
    </div>
  )
}
