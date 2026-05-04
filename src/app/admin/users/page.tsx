'use client'

import { useState, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminApi, handleStaffError } from '@/lib/admin-api'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { ReasonDialog } from '@/components/admin/ReasonDialog'
import { DataSurface } from '@/components/shared/DataSurface'
import { MobileDataCard } from '@/components/shared/MobileDataCard'
import { FilterDrawer } from '@/components/shared/FilterDrawer'
import { PageHeader } from '@/components/layout/PageHeader'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Search, ExternalLink, ShieldBan, ShieldCheck, ChevronLeft, ChevronRight } from 'lucide-react'
import type { AdminUser } from '@/types/admin'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth'
import { canChangeUserStatus } from '@/lib/permissions'

import { getRoleMeta, KNOWN_ROLES } from '@/lib/userRoleMeta'
import { getUserStatusMeta } from '@/lib/userStatusMeta'

const ROLES = KNOWN_ROLES

export default function AdminUsersPage() {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState<string>('all')
  const [statusTarget, setStatusTarget] = useState<{ id: string; status: string } | null>(null)
  const [page, setPage] = useState(0)
  const qc = useQueryClient()
  const actor = useAuthStore((s) => s.user)
  const actorRole = actor?.role ?? ''

  const { data: users, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'users', page],
    queryFn: () => adminApi.listUsers(page).then((r) => r.data.data ?? []),
  })

  const changeStatus = useMutation({
    mutationFn: ({ id, status, reason }: { id: string; status: string; reason: string }) =>
      adminApi.changeStatus(id, status, reason),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'users'] })
      toast.success('Статус обновлён')
      setStatusTarget(null)
    },
    onError: (err) => { handleStaffError(err); setStatusTarget(null) },
  })

  const filtered = useMemo(() => {
    if (!users) return []
    let list = users
    if (roleFilter !== 'all') list = list.filter((u) => u.role === roleFilter)
    if (query.trim()) {
      const q = query.toLowerCase()
      list = list.filter(
        (u) =>
          u.id.includes(q) ||
          u.identifiers.some((i) => i.value.toLowerCase().includes(q))
      )
    }
    return list
  }, [users, query, roleFilter])

  function primaryIdentifier(u: AdminUser) {
    return u.identifiers.find((i) => i.provider !== 'TELEGRAM')?.value ??
      u.identifiers[0]?.value ?? '—'
  }

  const activeFilterCount = (roleFilter !== 'all' ? 1 : 0) + (query.trim() ? 1 : 0)

  if (isError && !users) return <QueryErrorCard onRetry={() => void refetch()} />

  const filterBar = (
    <FilterDrawer activeCount={activeFilterCount}>
      <div className="relative flex-1 min-w-48">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Поиск по телефону, email..."
          aria-label="Поиск пользователей"
          className="pl-8 rounded-xl h-9"
        />
      </div>
      <div className="flex flex-wrap gap-1">
        {['all', ...ROLES].map((r) => (
          <Button
            key={r}
            variant={roleFilter === r ? 'default' : 'outline'}
            size="sm"
            className="rounded-xl h-9"
            onClick={() => setRoleFilter(r)}
          >
            {r === 'all' ? 'Все' : r}
          </Button>
        ))}
      </div>
    </FilterDrawer>
  )

  return (
    <div className="space-y-4">
      <PageHeader title="Пользователи" />

      <DataSurface
        items={filtered}
        isLoading={isLoading}
        emptyState={<div className="py-12 text-center text-text-muted">Пользователи не найдены</div>}
        toolbar={filterBar}
        density="compact"
        ariaLabel="Пользователи"
        renderCard={(u) => (
          <MobileDataCard
            key={u.id}
            title={primaryIdentifier(u)}
            subtitle={u.id.slice(0, 8) + '…'}
            status={{
              label: u.role,
              variant: getRoleMeta(u.role).badgeVariant,
            }}
            metadata={[
              { label: u.status },
              // F100: createdAt server-UTC. Render in UTC to keep admin date matching audit log conventions.
              { label: new Date(u.createdAt).toLocaleDateString('ru-RU', { timeZone: 'UTC' }) + ' UTC' },
            ]}
            actions={[
              {
                label: 'Открыть',
                onClick: () => { router.push(`/admin/users/${u.id}`) },
                icon: ExternalLink,
              },
              ...(canChangeUserStatus(actorRole) && u.status === 'ACTIVE'
                ? [{
                    label: 'Заблокировать',
                    onClick: () => setStatusTarget({ id: u.id, status: 'SUSPENDED' }),
                    variant: 'destructive' as const,
                    icon: ShieldBan,
                  }]
                : []),
              ...(canChangeUserStatus(actorRole) && u.status === 'SUSPENDED'
                ? [{
                    label: 'Разблокировать',
                    onClick: () => setStatusTarget({ id: u.id, status: 'ACTIVE' }),
                    icon: ShieldCheck,
                  }]
                : []),
            ]}
          />
        )}
        renderTable={() => (
          <div className="rounded-2xl border overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-surface-tinted">
                <tr>
                  {['Идентификатор', 'Роль', 'Статус', 'Дата регистрации', 'Действия'].map((h) => (
                    <th key={h} className="px-3 py-2 text-left font-medium text-xs text-text-muted">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {filtered.map((u) => (
                  <tr key={u.id} className="hover:bg-surface-tinted/50 transition-colors">
                    {/* eslint-disable-next-line jsx-a11y/control-has-associated-label */}
                    <td className="px-3 py-2">
                      <div>
                        <p className="font-medium text-sm">{primaryIdentifier(u)}</p>
                        <p className="text-xs text-text-muted font-mono">{u.id.slice(0, 8)}…</p>
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <span className={`inline-flex items-center rounded-lg px-2 py-0.5 text-xs font-medium ${getRoleMeta(u.role).colorClass}`}>
                        {u.role}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      <span className={`inline-flex items-center rounded-lg px-2 py-0.5 text-xs font-medium ${getUserStatusMeta(u.status).colorClass}`}>
                        {u.status}
                      </span>
                    </td>
                    {/* F100: render server-UTC createdAt in UTC explicitly. */}
                    <td className="px-3 py-2 text-text-muted text-sm">
                      {new Date(u.createdAt).toLocaleDateString('ru-RU', { timeZone: 'UTC' })} UTC
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex gap-1">
                        <Link href={`/admin/users/${u.id}`}>
                          <Button variant="outline" size="sm" className="rounded-lg h-9 text-xs">Открыть</Button>
                        </Link>
                        {canChangeUserStatus(actorRole) && u.status === 'ACTIVE' && (
                          <Button
                            variant="outline" size="sm"
                            className="rounded-lg h-9 text-xs text-orange-600 border-orange-200"
                            onClick={() => setStatusTarget({ id: u.id, status: 'SUSPENDED' })}
                            disabled={changeStatus.isPending}
                          >
                            Заблокировать
                          </Button>
                        )}
                        {canChangeUserStatus(actorRole) && u.status === 'SUSPENDED' && (
                          <Button
                            variant="outline" size="sm"
                            className="rounded-lg h-9 text-xs text-green-600 border-green-200"
                            onClick={() => setStatusTarget({ id: u.id, status: 'ACTIVE' })}
                            disabled={changeStatus.isPending}
                          >
                            Разблокировать
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      />

      {/* Pagination controls */}
      <div className="flex items-center justify-between">
        <Button variant="outline" size="sm" className="rounded-xl"
          disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>
          <ChevronLeft size={14} className="mr-1" /> Назад
        </Button>
        <span className="text-xs text-text-muted">Страница {page + 1}</span>
        <Button variant="outline" size="sm" className="rounded-xl"
          disabled={(users ?? []).length < 50} onClick={() => setPage((p) => p + 1)}>
          Вперёд <ChevronRight size={14} className="ml-1" />
        </Button>
      </div>

      <ReasonDialog
        open={statusTarget !== null}
        onOpenChange={(v) => { if (!v) setStatusTarget(null) }}
        title={statusTarget?.status === 'SUSPENDED' ? 'Заблокировать пользователя' : 'Разблокировать пользователя'}
        description="Укажите причину. Это действие будет записано в аудит."
        actionLabel={statusTarget?.status === 'SUSPENDED' ? 'Заблокировать' : 'Разблокировать'}
        actionVariant="destructive"
        isPending={changeStatus.isPending}
        onConfirm={(reason) => {
          if (statusTarget) changeStatus.mutate({ id: statusTarget.id, status: statusTarget.status, reason })
        }}
      />
    </div>
  )
}
