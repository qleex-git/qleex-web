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
import { Search, ExternalLink, ShieldBan, ShieldCheck } from 'lucide-react'
import type { AdminUser } from '@/types/admin'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth'
import { canChangeUserStatus } from '@/lib/permissions'

const ROLES = ['CLIENT', 'MASTER', 'SUPPORT', 'FINANCE', 'ADMIN', 'SUPER_ADMIN'] as const
const ROLE_COLORS: Record<string, string> = {
  CLIENT: 'bg-gray-100 text-gray-700',
  MASTER: 'bg-violet-100 text-violet-700',
  ADMIN: 'bg-red-100 text-red-700',
  SUPPORT: 'bg-blue-100 text-blue-700',
  FINANCE: 'bg-amber-100 text-amber-700',
  SUPER_ADMIN: 'bg-red-100 text-red-800',
}
const STATUS_COLORS: Record<string, string> = {
  ACTIVE: 'bg-green-100 text-green-700',
  SUSPENDED: 'bg-orange-100 text-orange-700',
  BANNED: 'bg-red-100 text-red-700',
}
const ROLE_BADGE_VARIANT: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  CLIENT: 'outline',
  MASTER: 'secondary',
  ADMIN: 'destructive',
  SUPPORT: 'default',
  FINANCE: 'outline',
  SUPER_ADMIN: 'destructive',
}

export default function AdminUsersPage() {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState<string>('all')
  const [statusTarget, setStatusTarget] = useState<{ id: string; status: string } | null>(null)
  const qc = useQueryClient()
  const actor = useAuthStore((s) => s.user)
  const actorRole = actor?.role ?? ''

  const { data: users, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'users'],
    queryFn: () => adminApi.listUsers().then((r) => r.data.data ?? []),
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
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Поиск по телефону, email..."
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
        emptyState={<div className="py-12 text-center text-muted-foreground">Пользователи не найдены</div>}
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
              variant: ROLE_BADGE_VARIANT[u.role] ?? 'outline',
            }}
            metadata={[
              { label: u.status },
              { label: new Date(u.createdAt).toLocaleDateString('ru-RU') },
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
              <thead className="bg-muted/50">
                <tr>
                  {['Идентификатор', 'Роль', 'Статус', 'Дата регистрации', 'Действия'].map((h) => (
                    <th key={h} className="px-3 py-2 text-left font-medium text-xs text-muted-foreground">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {filtered.map((u) => (
                  <tr key={u.id} className="hover:bg-muted/30 transition-colors">
                    <td className="px-3 py-2">
                      <div>
                        <p className="font-medium text-sm">{primaryIdentifier(u)}</p>
                        <p className="text-xs text-muted-foreground font-mono">{u.id.slice(0, 8)}…</p>
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <span className={`inline-flex items-center rounded-lg px-2 py-0.5 text-xs font-medium ${ROLE_COLORS[u.role] ?? 'bg-gray-100 text-gray-700'}`}>
                        {u.role}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      <span className={`inline-flex items-center rounded-lg px-2 py-0.5 text-xs font-medium ${STATUS_COLORS[u.status] ?? 'bg-gray-100 text-gray-700'}`}>
                        {u.status}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-muted-foreground text-sm">
                      {new Date(u.createdAt).toLocaleDateString('ru-RU')}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex gap-1">
                        <Link href={`/admin/users/${u.id}`}>
                          <Button variant="outline" size="sm" className="rounded-lg h-7 text-xs">Открыть</Button>
                        </Link>
                        {canChangeUserStatus(actorRole) && u.status === 'ACTIVE' && (
                          <Button
                            variant="outline" size="sm"
                            className="rounded-lg h-7 text-xs text-orange-600 border-orange-200"
                            onClick={() => setStatusTarget({ id: u.id, status: 'SUSPENDED' })}
                            disabled={changeStatus.isPending}
                          >
                            Заблокировать
                          </Button>
                        )}
                        {canChangeUserStatus(actorRole) && u.status === 'SUSPENDED' && (
                          <Button
                            variant="outline" size="sm"
                            className="rounded-lg h-7 text-xs text-green-600 border-green-200"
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
