'use client'

import { Suspense, useMemo, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminApi, handleStaffError } from '@/lib/admin-api'
import { useFilterParams, enumCodec } from '@/hooks/useFilterParams'
import { Button } from '@/components/ui/button'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { ReasonDialog } from '@/components/admin/ReasonDialog'
import { DataSurface } from '@/components/shared/DataSurface'
import { MobileDataCard } from '@/components/shared/MobileDataCard'
import { FilterDrawer } from '@/components/shared/FilterDrawer'
import { PageHeader } from '@/components/layout/PageHeader'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth'
import { canModerateMasters } from '@/lib/permissions'
import type { AdminMasterModerationDto, MasterModerationStatus } from '@/types/admin'
import { Check, X, Ban, Clock, ExternalLink, Unlock } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

// Closed rejection taxonomy — mirrors the backend ModerationRejectionCategory enum.
const REJECTION_CATEGORIES: { value: string; label: string }[] = [
  { value: 'PHOTO_QUALITY', label: 'Качество фото' },
  { value: 'STOCK_OR_NOT_OWN_PHOTO', label: 'Чужие/стоковые фото' },
  { value: 'CONTACT_INFO_IN_PROFILE', label: 'Контакты в профиле' },
  { value: 'INCOMPLETE_PROFILE', label: 'Неполный профиль' },
  { value: 'WRONG_CATEGORY', label: 'Неверная категория' },
  { value: 'INAPPROPRIATE_CONTENT', label: 'Недопустимый контент' },
  { value: 'PROHIBITED_OR_UNLICENSED_SERVICE', label: 'Запрещённая/нелицензир. услуга' },
  { value: 'SUSPECTED_FRAUD', label: 'Подозрение на мошенничество' },
  { value: 'OTHER', label: 'Другое' },
]

const STATUS_META: Record<MasterModerationStatus, { label: string; badge: 'secondary' | 'status-success' | 'status-error'; colorClass: string }> = {
  // DRAFT never reaches the moderation queue (it's off-queue until auto-submit → PENDING); kept for type completeness.
  DRAFT: { label: 'Черновик', badge: 'secondary', colorClass: 'bg-gray-100 text-gray-600' },
  PENDING: { label: 'На проверке', badge: 'secondary', colorClass: 'bg-amber-100 text-amber-700' },
  APPROVED: { label: 'Одобрен', badge: 'status-success', colorClass: 'bg-state-success/10 text-state-success' },
  REJECTED: { label: 'Отклонён', badge: 'status-error', colorClass: 'bg-state-error/10 text-state-error' },
  BLOCKED: { label: 'Заблокирован', badge: 'secondary', colorClass: 'bg-gray-200 text-gray-700' },
}

// Status filter options for the moderation queue toolbar (label shown to admin).
// DRAFT is excluded — drafts are off the queue, the admin only filters submittable statuses.
const STATUS_FILTERS: { value: Exclude<MasterModerationStatus, 'DRAFT'>; label: string }[] = [
  { value: 'PENDING', label: 'На проверке' },
  { value: 'REJECTED', label: 'Отклонённые' },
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

type ReasonTarget = { id: string; action: 'REJECT' | 'BLOCK' | 'UNBLOCK' }

function AdminModerationContent() {
  const qc = useQueryClient()
  const router = useRouter()
  const actor = useAuthStore((s) => s.user)
  const canModerate = canModerateMasters(actor?.role ?? '')

  const [reasonTarget, setReasonTarget] = useState<ReasonTarget | null>(null)

  const { filters, setFilter, activeCount } = useFilterParams({
    codecs: {
      status: enumCodec(['PENDING', 'REJECTED', 'BLOCKED', 'APPROVED'] as const, 'PENDING'),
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

  const invalidate = () => qc.invalidateQueries({ queryKey: ['admin', 'moderation'] })

  const approve = useMutation({
    mutationFn: (id: string) => adminApi.approveMaster(id),
    onSuccess: () => { invalidate(); toast.success('Профиль одобрен') },
    onError: handleStaffError,
  })

  const reject = useMutation({
    mutationFn: ({ id, category, note }: { id: string; category: string; note: string }) =>
      adminApi.rejectMaster(id, { category, note }),
    onSuccess: () => { invalidate(); toast.success('Профиль отклонён'); setReasonTarget(null) },
    onError: (err) => { handleStaffError(err); setReasonTarget(null) },
  })

  const block = useMutation({
    mutationFn: ({ id, category, note }: { id: string; category: string; note: string }) =>
      adminApi.blockMaster(id, { category, note }),
    onSuccess: () => { invalidate(); toast.success('Профиль заблокирован'); setReasonTarget(null) },
    onError: (err) => { handleStaffError(err); setReasonTarget(null) },
  })

  const unblock = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => adminApi.unblockMaster(id, reason),
    onSuccess: () => { invalidate(); toast.success('Профиль разблокирован'); setReasonTarget(null) },
    onError: (err) => { handleStaffError(err); setReasonTarget(null) },
  })

  const mutating = approve.isPending || reject.isPending || block.isPending || unblock.isPending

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

  function rowActions(m: AdminMasterModerationDto) {
    const actions: { label: string; icon: typeof Check; variant: 'outline' | 'destructive'; onClick: () => void }[] = [
      { label: 'Профиль', icon: ExternalLink, variant: 'outline', onClick: () => router.push(`/users/${m.userId}`) },
    ]
    if (!canModerate) return actions
    // Approve / reject are only valid on PENDING profiles (backend enforces the same).
    if (m.moderationStatus === 'PENDING') {
      actions.push(
        { label: 'Одобрить', icon: Check, variant: 'outline' as const, onClick: () => approve.mutate(m.id) },
        { label: 'Отклонить', icon: X, variant: 'outline' as const, onClick: () => setReasonTarget({ id: m.id, action: 'REJECT' }) },
      )
    }
    // Block is allowed on any non-blocked profile; unblock only on a blocked one (reverses the block).
    if (m.moderationStatus !== 'BLOCKED') {
      actions.push(
        { label: 'Заблокировать', icon: Ban, variant: 'destructive' as const, onClick: () => setReasonTarget({ id: m.id, action: 'BLOCK' }) },
      )
    } else {
      actions.push(
        { label: 'Разблокировать', icon: Unlock, variant: 'outline' as const, onClick: () => setReasonTarget({ id: m.id, action: 'UNBLOCK' }) },
      )
    }
    return actions
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Модерация мастеров" description="Новые профили мастеров на проверке перед публикацией в каталоге" />

      <DataSurface
        items={sorted}
        isLoading={isLoading}
        toolbar={filterBar}
        density="compact"
        ariaLabel="Очередь модерации мастеров"
        emptyState={<div className="py-12 text-center text-text-muted">Очередь пуста — все профили проверены</div>}
        renderCard={(m) => {
          const meta = STATUS_META[m.moderationStatus]
          return (
            <MobileDataCard
              key={m.id}
              title={m.displayName}
              subtitle={m.city ?? '— без города —'}
              status={{ label: meta.label, variant: meta.badge }}
              metadata={[
                { icon: Clock, label: `В очереди: ${ageInQueue(m.submittedAt)}` },
                { label: `Заполнен: ${m.profileCompleteness ?? 0}%` },
              ]}
              actions={rowActions(m)}
            />
          )
        }}
        renderTable={() => (
          <div className="rounded-2xl border overflow-hidden">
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
                  const meta = STATUS_META[m.moderationStatus]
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
                        <div className="flex flex-wrap gap-1.5">
                          <Link href={`/users/${m.userId}`}>
                            <Button variant="outline" size="sm" className="rounded-lg h-8 text-xs">
                              <ExternalLink size={13} className="mr-1" /> Профиль
                            </Button>
                          </Link>
                          {canModerate && (
                            <>
                            {m.moderationStatus === 'PENDING' && (
                              <>
                                <Button variant="outline" size="sm" className="rounded-lg h-8 text-xs text-green-600 border-green-200"
                                  disabled={mutating} onClick={() => approve.mutate(m.id)}>
                                  <Check size={13} className="mr-1" /> Одобрить
                                </Button>
                                <Button variant="outline" size="sm" className="rounded-lg h-8 text-xs text-red-600 border-red-200"
                                  disabled={mutating} onClick={() => setReasonTarget({ id: m.id, action: 'REJECT' })}>
                                  <X size={13} className="mr-1" /> Отклонить
                                </Button>
                              </>
                            )}
                            {m.moderationStatus !== 'BLOCKED' ? (
                              <Button variant="destructive" size="sm" className="rounded-lg h-8 text-xs"
                                disabled={mutating} onClick={() => setReasonTarget({ id: m.id, action: 'BLOCK' })}>
                                <Ban size={13} className="mr-1" /> Заблокировать
                              </Button>
                            ) : (
                              <Button variant="outline" size="sm" className="rounded-lg h-8 text-xs text-green-600 border-green-200"
                                disabled={mutating} onClick={() => setReasonTarget({ id: m.id, action: 'UNBLOCK' })}>
                                <Unlock size={13} className="mr-1" /> Разблокировать
                              </Button>
                            )}
                            </>
                          )}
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

      <ReasonDialog
        open={reasonTarget !== null}
        onOpenChange={(v) => { if (!v) setReasonTarget(null) }}
        title={
          reasonTarget?.action === 'BLOCK' ? 'Заблокировать профиль'
            : reasonTarget?.action === 'UNBLOCK' ? 'Разблокировать профиль'
              : 'Отклонить профиль'
        }
        description={
          reasonTarget?.action === 'BLOCK'
            ? 'Будущие записи мастера будут отменены. Профиль можно разблокировать позже. Укажите категорию и причину.'
            : reasonTarget?.action === 'UNBLOCK'
              ? 'Профиль снова станет виден в каталоге (статус «Одобрен»). Ранее отменённые записи не восстановятся. Укажите причину.'
              : 'Мастер увидит причину и сможет исправить профиль — после сохранения он снова уйдёт на проверку. Укажите категорию и причину.'
        }
        actionLabel={
          reasonTarget?.action === 'BLOCK' ? 'Заблокировать'
            : reasonTarget?.action === 'UNBLOCK' ? 'Разблокировать'
              : 'Отклонить'
        }
        actionVariant={reasonTarget?.action === 'UNBLOCK' ? 'default' : 'destructive'}
        isPending={
          reasonTarget?.action === 'BLOCK' ? block.isPending
            : reasonTarget?.action === 'UNBLOCK' ? unblock.isPending
              : reject.isPending
        }
        // Unblock takes a free-text reason only (no rejection category).
        categories={reasonTarget?.action === 'UNBLOCK' ? undefined : REJECTION_CATEGORIES}
        onConfirm={(note, category) => {
          if (!reasonTarget) return
          if (reasonTarget.action === 'UNBLOCK') { unblock.mutate({ id: reasonTarget.id, reason: note }); return }
          if (!category) return
          if (reasonTarget.action === 'BLOCK') block.mutate({ id: reasonTarget.id, category, note })
          else reject.mutate({ id: reasonTarget.id, category, note })
        }}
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
