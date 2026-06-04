'use client'

import { useState, type ElementType } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import { adminApi, handleStaffError, type StaffEntry } from '@/lib/admin-api'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { PageHeader } from '@/components/layout/PageHeader'
import { useAuthStore } from '@/stores/auth'
import { isSuperAdmin } from '@/lib/staff'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'
import { ShieldCheck, Trash2, Send, Users, UserCog } from 'lucide-react'

type Tab = 'admins' | 'supports' | 'ban-users' | 'ban-masters'

export default function AdminStaffPage() {
  const actorRole = useAuthStore((s) => s.user?.role ?? '')
  const superAdmin = isSuperAdmin(actorRole)
  const [tab, setTab] = useState<Tab>(superAdmin ? 'admins' : 'supports')

  const allTabs: { key: Tab; label: string; icon: ElementType; show: boolean }[] = [
    { key: 'admins', label: 'Админы', icon: ShieldCheck, show: superAdmin },
    { key: 'supports', label: 'Саппорты', icon: UserCog, show: true },
    { key: 'ban-users', label: 'Бан пользователей', icon: Users, show: true },
    { key: 'ban-masters', label: 'Бан мастеров', icon: Users, show: true },
  ]
  const tabs = allTabs.filter((t) => t.show)

  return (
    <div className="space-y-5">
      <PageHeader title="Сотрудники" description="Управление администраторами и саппортами" />

      <div className="flex flex-wrap gap-1 rounded-xl bg-surface-tinted p-1">
        {tabs.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={cn(
              'flex flex-1 items-center justify-center gap-2 rounded-lg py-2.5 text-[14px] font-medium',
              tab === key ? 'bg-white text-foreground shadow-sm' : 'text-text-muted hover:text-foreground',
            )}
          >
            <Icon size={15} />
            {label}
          </button>
        ))}
      </div>

      {tab === 'admins' && superAdmin && <StaffTab staffRole="ADMIN" />}
      {tab === 'supports' && <StaffTab staffRole="SUPPORT" />}
      {tab === 'ban-users' && <BanLink banRole="CLIENT" label="пользователей" />}
      {tab === 'ban-masters' && <BanLink banRole="MASTER" label="мастеров" />}
    </div>
  )
}

/** Create + list + remove ADMIN/SUPPORT staff. */
function StaffTab({ staffRole: role }: { staffRole: 'ADMIN' | 'SUPPORT' }) {
  const qc = useQueryClient()
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'staff'],
    queryFn: () => adminApi.listStaff().then((r) => r.data.data ?? []),
  })
  const rows: StaffEntry[] = (data ?? []).filter((s) => s.role === role)

  const invalidate = () => qc.invalidateQueries({ queryKey: ['admin', 'staff'] })

  const create = useMutation({
    mutationFn: () => adminApi.createStaff(email.trim(), name.trim(), role),
    onSuccess: () => {
      toast.success('Приглашение отправлено')
      setEmail(''); setName('')
      invalidate()
    },
    onError: handleStaffError,
  })
  const remove = useMutation({
    mutationFn: (id: string) => adminApi.removeStaff(id),
    onSuccess: () => { toast.success('Сотрудник удалён'); invalidate() },
    onError: handleStaffError,
  })
  const reinvite = useMutation({
    mutationFn: (id: string) => adminApi.reinviteStaff(id),
    onSuccess: () => { toast.success('Приглашение переотправлено'); invalidate() },
    onError: handleStaffError,
  })

  const canSubmit = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) && name.trim().length > 0 && !create.isPending

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border-rest p-4">
        <div className="mb-3 text-[14px] font-medium text-foreground">
          Пригласить {role === 'ADMIN' ? 'администратора' : 'саппорта'}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input placeholder="email@qleex.com" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Input placeholder="Имя" value={name} onChange={(e) => setName(e.target.value)} />
          <Button onClick={() => create.mutate()} disabled={!canSubmit}>
            <Send size={15} className="mr-1.5" /> Пригласить
          </Button>
        </div>
        <p className="mt-2 text-[12px] text-text-muted">
          На почту придёт ссылка подтверждения и временный пароль (меняется при первом входе).
        </p>
      </div>

      {isError ? (
        <QueryErrorCard onRetry={refetch} />
      ) : isLoading ? (
        <div className="text-[14px] text-text-muted">Загрузка…</div>
      ) : rows.length === 0 ? (
        <div className="text-[14px] text-text-muted">Пока нет {role === 'ADMIN' ? 'администраторов' : 'саппортов'}.</div>
      ) : (
        <div className="divide-y divide-border-rest rounded-xl border border-border-rest">
          {rows.map((s) => (
            <div key={s.id} className="flex items-center justify-between gap-3 p-3">
              <div className="min-w-0">
                <div className="truncate text-[14px] font-medium text-foreground">{s.name || '—'}</div>
                <div className="truncate text-[13px] text-text-muted">{s.email}</div>
              </div>
              <div className="flex items-center gap-2">
                {s.invitePending && (
                  <>
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[12px] text-amber-700">Не подтверждён</span>
                    <Button variant="outline" size="sm" onClick={() => reinvite.mutate(s.id)} disabled={reinvite.isPending}>
                      Переотправить
                    </Button>
                  </>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => { if (confirm(`Удалить ${s.email}?`)) remove.mutate(s.id) }}
                  disabled={remove.isPending}
                >
                  <Trash2 size={14} />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/** Bans live on the Users page (full UI: search, reason, pagination) — link there filtered by role. */
function BanLink({ banRole: role, label }: { banRole: string; label: string }) {
  return (
    <div className="rounded-xl border border-border-rest p-6 text-center">
      <p className="text-[14px] text-text-muted">
        Блокировка {label} — на странице «Пользователи» (поиск, причина, история).
      </p>
      <Link href={`/users?role=${role}`} className="mt-3 inline-block">
        <Button variant="outline">Открыть {label}</Button>
      </Link>
    </div>
  )
}
