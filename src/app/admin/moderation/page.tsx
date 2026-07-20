'use client'

import { Suspense, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { adminApi } from '@/lib/admin-api'
import { useFilterParams, enumCodec } from '@/hooks/useFilterParams'
import { Button } from '@/components/ui/button'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { DataSurface } from '@/components/shared/DataSurface'
import { EmptyState } from '@/components/shared/EmptyState'
import { MobileDataCard } from '@/components/shared/MobileDataCard'
import { FilterDrawer } from '@/components/shared/FilterDrawer'
import { PageHeader } from '@/components/layout/PageHeader'
import { ModerationActionMenu } from '@/components/admin/ModerationActionMenu'
import { useAuthStore } from '@/stores/auth'
import { getMasterModerationMeta } from '@/lib/masterModerationMeta'
import type { AdminMasterModerationDto, MasterModerationStatus } from '@/types/admin'
import type { ModerationSubject } from '@/lib/moderationActions'
import { Clock, ExternalLink } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

// Label + badge color come from the shared getMasterModerationMeta registry (do
// not re-declare inline — the map used to drift, e.g. "На проверке" vs registry
// "Мастер на проверке"). Only the MobileDataCard badge *variant* is derived here,
// since the registry carries a colorClass but no design-system badge variant.
function moderationBadgeVariant(status: MasterModerationStatus): 'secondary' | 'status-success' | 'status-error' {
  if (status === 'APPROVED') return 'status-success'
  if (status === 'REJECTED' || status === 'BLOCKED') return 'status-error'
  return 'secondary'
}

// Status filter options for the moderation queue toolbar (label shown to admin).
// DRAFT is excluded — drafts are off the queue, the admin only filters submittable statuses.
const STATUS_FILTERS: { value: Exclude<MasterModerationStatus, 'DRAFT'>; label: string }[] = [
  { value: 'PENDING', label: 'На проверке' },
  { value: 'REJECTED', label: 'Отклонённые' },
  { value: 'PAUSED', label: 'На паузе' },
  { value: 'BLOCKED', label: 'Заблокированные' },
  { value: 'APPROVED', label: 'Одобренные' },
]

/** Human-readable age in queue from an ISO submittedAt timestamp. */
function ageInQueue(submittedAt: string | null): string {
  if (!submittedAt) return '—'
  const ms = Date.now() - new Date(submittedAt).getTime()
  if (ms < 0) return 'только что'
  const minutes = Math.floor(ms / 60000)
  if (minutes < 60) return `${minutes} мин`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} ч`
  const days = Math.floor(hours / 24)
  return `${days} дн`
}

function AdminModerationContent() {
  const router = useRouter()
  const actor = useAuthStore((s) => s.user)
  const actorRole = actor?.role ?? ''

  const { filters, setFilter, activeCount } = useFilterParams({
    codecs: {
      status: enumCodec(['PENDING', 'REJECTED', 'PAUSED', 'BLOCKED', 'APPROVED'] as const, 'PENDING'),
    },
  })
  const status = filters.status

  const { data: masters, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'moderation', status],
    queryFn: () => adminApi.listModerationQueue(status).then((r) => r.data.data ?? []),
  })

  // Oldest-first: the backend already orders by submitted_at ASC, but sort
  // defensively so the SLA-critical "longest waiting" master is always on top.
  const sorted = useMemo(
    () => [...(masters ?? [])].sort((a, b) => {
      const ta = a.submittedAt ? new Date(a.submittedAt).getTime() : 0
      const tb = b.submittedAt ? new Date(b.submittedAt).getTime() : 0
      return ta - tb
    }),
    [masters],
  )

  // A queue row is always an ACTIVE-account master (banned accounts aren't in the
  // catalogue queue) — the menu still exposes the account ban/suspend actions on
  // top of the moderation ones, giving the operator one control per row.
  const subjectFor = (m: AdminMasterModerationDto): ModerationSubject => ({
    role: 'MASTER',
    accountStatus: 'ACTIVE',
    moderationStatus: m.moderationStatus,
    isSelf: false,
    perms: actorRole,
  })

  if (isError && !masters) return <QueryErrorCard onRetry={() => void refetch()} />

  const filterBar = (
    <FilterDrawer activeCount={activeCount}>
      <div className="flex flex-wrap gap-1">
        {STATUS_FILTERS.map((s) => (
          <Button key={s.value} variant={status === s.value ? 'default' : 'outline'} size="sm"
            className="rounded-xl h-9" onClick={() => setFilter('status', s.value)}>
            {s.label}
          </Button>
        ))}
      </div>
    </FilterDrawer>
  )

  return (
    <div className="space-y-4">
      <PageHeader title="Модерация мастеров" description="Новые профили мастеров на проверке перед публикацией в каталоге" />

      <DataSurface
        items={sorted}
        isLoading={isLoading}
        toolbar={filterBar}
        density="compact"
        ariaLabel="Очередь модерации мастеров"
        emptyState={<EmptyState size="inline" title="Очередь пуста — все профили проверены" />}
        renderCard={(m) => {
          const meta = getMasterModerationMeta(m.moderationStatus)
          return (
            <MobileDataCard
              key={m.id}
              title={m.displayName}
              subtitle={m.city ?? '— без города —'}
              status={{ label: meta.label, variant: moderationBadgeVariant(m.moderationStatus) }}
              metadata={[
                { icon: Clock, label: `В очереди: ${ageInQueue(m.submittedAt)}` },
                { label: `Заполнен: ${m.profileCompleteness ?? 0}%` },
              ]}
              actions={[
                { label: 'Профиль', icon: ExternalLink, onClick: () => router.push(`/users/${m.userId}`) },
              ]}
              menu={
                <ModerationActionMenu
                  subject={subjectFor(m)}
                  userId={m.userId}
                  masterId={m.id}
                  variant="compact"
                />
              }
            />
          )
        }}
        renderTable={() => (
          <div className="rounded-2xl border overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-surface-tinted">
                <tr>
                  {['Мастер', 'Город', 'Заполнен', 'В очереди', 'Статус', 'Действия'].map((h) => (
                    <th key={h} className="px-3 py-2 text-left font-medium text-xs text-text-muted">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {sorted.map((m) => {
                  const meta = getMasterModerationMeta(m.moderationStatus)
                  return (
                    <tr key={m.id} className="hover:bg-surface-tinted/50 transition-colors">
                      <td className="px-3 py-2 font-medium text-sm">{m.displayName}</td>
                      <td className="px-3 py-2 text-text-muted text-sm">{m.city ?? '—'}</td>
                      <td className="px-3 py-2 text-text-muted text-sm">{m.profileCompleteness ?? 0}%</td>
                      <td className="px-3 py-2 text-text-muted text-sm">{ageInQueue(m.submittedAt)}</td>
                      <td className="px-3 py-2">
                        <span className={`inline-flex items-center rounded-lg px-2 py-0.5 text-xs font-medium ${meta.colorClass}`}>
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-1.5">
                          <Link href={`/users/${m.userId}`}>
                            <Button variant="outline" size="sm" className="rounded-lg h-8 text-xs">
                              <ExternalLink size={13} className="mr-1" /> Профиль
                            </Button>
                          </Link>
                          <ModerationActionMenu
                            subject={subjectFor(m)}
                            userId={m.userId}
                            masterId={m.id}
                            variant="compact"
                          />
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      />
    </div>
  )
}

export default function AdminModerationPage() {
  return (
    <Suspense fallback={<div className="p-4" />}>
      <AdminModerationContent />
    </Suspense>
  )
}
