'use client'

import { useState, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminApi, handleStaffError, ADMIN_PAGE_SIZE } from '@/lib/admin-api'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { ReasonDialog } from '@/components/admin/ReasonDialog'
import { DataSurface } from '@/components/shared/DataSurface'
import { MobileDataCard } from '@/components/shared/MobileDataCard'
import { FilterDrawer } from '@/components/shared/FilterDrawer'
import { PageHeader } from '@/components/layout/PageHeader'
import Link from 'next/link'
import { useRouter, useSearchParams, usePathname } from 'next/navigation'
import { Search, ExternalLink, ShieldBan, ShieldCheck, ChevronLeft, ChevronRight } from 'lucide-react'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth'
import { canChangeUserStatus } from '@/lib/permissions'

import { getRoleMeta, KNOWN_ROLES } from '@/lib/userRoleMeta'
import { getUserStatusMeta } from '@/lib/userStatusMeta'
import { getMasterModerationMeta } from '@/lib/masterModerationMeta'
import { UserStatusBadge } from '@/components/admin/UserStatusBadge'
import { PersonIdentity } from '@/components/admin/PersonIdentity'
import { displayName, primaryIdentifier, searchHaystack } from '@/lib/adminIdentity'

const ROLES = KNOWN_ROLES

export default function AdminUsersPage() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  // Pagination + role filter live in the URL so they survive navigation,
  // browser back, and reload (and the page is shareable). Both are applied
  // SERVER-SIDE (role passed to listUsers, pagination walks the filtered set).
  // Only the text `query` is a client-side filter over the fetched page, kept
  // local for instant feedback without a router write per keystroke (its "on
  // this page" caveat is acceptable; the role filter must be authoritative).
  const page = Math.max(0, Number(searchParams.get('page') ?? '0') || 0)
  const roleFilter = searchParams.get('role') ?? 'all'
  const [query, setQuery] = useState('')
  const [statusTarget, setStatusTarget] = useState<{ id: string; status: string } | null>(null)
  const qc = useQueryClient()

  function setParams(updates: Record<string, string | undefined>) {
    const params = new URLSearchParams(searchParams.toString())
    for (const [key, value] of Object.entries(updates)) {
      if (value) params.set(key, value)
      else params.delete(key)
    }
    const qs = params.toString()
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
  }
  const actor = useAuthStore((s) => s.user)
  const actorRole = actor?.role ?? ''

  const needsAttentionFilter = searchParams.get('needsAttention') === 'true'

  const { data: users, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'users', page, roleFilter, needsAttentionFilter],
    queryFn: () =>
      adminApi
        .listUsers(page, roleFilter === 'all' ? undefined : roleFilter, needsAttentionFilter)
        .then((r) => r.data.data ?? []),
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
    // Role is filtered server-side (see the query above). Only the free-text
    // search runs client-side, over the current page.
    if (query.trim()) {
      const q = query.toLowerCase()
      // Match name, email/identifiers, and id (shared haystack).
      list = list.filter((u) => searchHaystack(u).includes(q))
    }
    return list
  }, [users, query])

  const activeFilterCount = (roleFilter !== 'all' ? 1 : 0) + (query.trim() ? 1 : 0) + (needsAttentionFilter ? 1 : 0)

  if (isError && !users) return <QueryErrorCard onRetry={() => void refetch()} />

  const filterBar = (
    <FilterDrawer activeCount={activeFilterCount}>
      <div className="relative flex-1 min-w-48">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Поиск по имени, email, телефону..."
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
            onClick={() => setParams({ role: r === 'all' ? undefined : r, page: undefined })}
          >
            {r === 'all' ? 'Все' : r}
          </Button>
        ))}
      </div>
      <Button
        variant={needsAttentionFilter ? 'default' : 'outline'}
        size="sm"
        className="rounded-xl h-9"
        onClick={() => setParams({ needsAttention: needsAttentionFilter ? undefined : 'true', page: undefined })}
      >
        ⚠ Требуют внимания
      </Button>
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
            title={displayName(u) ?? primaryIdentifier(u)}
            subtitle={displayName(u) ? primaryIdentifier(u) : u.id.slice(0, 8) + '…'}
            status={{
              label: u.role,
              variant: getRoleMeta(u.role).badgeVariant,
            }}
            metadata={[
              { label: getUserStatusMeta(u.status).label },
              ...(u.masterProfile?.moderationStatus && u.masterProfile.moderationStatus !== 'APPROVED'
                ? [{ label: getMasterModerationMeta(u.masterProfile.moderationStatus).label }]
                : []),
              // F100: createdAt server-UTC. Render in UTC to keep admin date matching audit log conventions.
              { label: new Date(u.createdAt).toLocaleDateString('ru-RU', { timeZone: 'UTC' }) + ' UTC' },
              ...(u.needsAttention ? [{ label: '⚠ нужно подтвердить' }] : []),
            ]}
            actions={[
              {
                label: 'Открыть',
                onClick: () => { router.push(`/users/${u.id}`) },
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
          <div className="rounded-2xl border overflow-x-auto">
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
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2">
                        {u.needsAttention && (
                          <span
                            className="inline-block h-2 w-2 shrink-0 rounded-full bg-state-warning"
                            title="Нужно подтвердить (модерация / адрес / контакт)"
                            aria-label="Нужно подтвердить"
                          />
                        )}
                        <PersonIdentity user={u} />
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <span className={`inline-flex items-center rounded-lg px-2 py-0.5 text-xs font-medium ${getRoleMeta(u.role).colorClass}`}>
                        {u.role}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      <UserStatusBadge status={u.status} moderationStatus={u.masterProfile?.moderationStatus} />
                    </td>
                    {/* F100: render server-UTC createdAt in UTC explicitly. */}
                    <td className="px-3 py-2 text-text-muted text-sm">
                      {new Date(u.createdAt).toLocaleDateString('ru-RU', { timeZone: 'UTC' })} UTC
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex gap-1">
                        <Link href={`/users/${u.id}`}>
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
                            className="rounded-lg h-9 text-xs text-state-success border-state-success/30"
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
          disabled={page === 0} onClick={() => setParams({ page: page - 1 > 0 ? String(page - 1) : undefined })}>
          <ChevronLeft size={14} className="mr-1" /> Назад
        </Button>
        <span className="text-xs text-text-muted">Страница {page + 1}</span>
        <Button variant="outline" size="sm" className="rounded-xl"
          disabled={(users ?? []).length < ADMIN_PAGE_SIZE} onClick={() => setParams({ page: String(page + 1) })}>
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
          // Routine moderation action — no step-up (reason + audit recorded server-side).
          if (statusTarget) {
            changeStatus.mutateAsync({ id: statusTarget.id, status: statusTarget.status, reason })
          }
        }}
      />
    </div>
  )
}
