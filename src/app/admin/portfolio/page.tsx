'use client'

import { Suspense, useState } from 'react'
import { useFilterParams, enumCodec, numberCodec } from '@/hooks/useFilterParams'
import Image from 'next/image'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminApi, handleStaffError } from '@/lib/admin-api'
// Skeleton replaced with motion-shimmer
import { Button } from '@/components/ui/button'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { ReasonDialog } from '@/components/admin/ReasonDialog'
import { PageHeader } from '@/components/layout/PageHeader'
import { ModerationQueueBanner } from '@/components/admin/ModerationQueueBanner'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth'
import { canModeratePortfolio } from '@/lib/permissions'
import type { ModerationStatus, ModerationStatusFilter } from '@/types/admin'

const STATUS_COLORS: Record<string, string> = {
  APPROVED: 'bg-green-100 text-green-700',
  REJECTED: 'bg-red-100 text-red-700',
  PENDING: 'bg-amber-100 text-amber-700',
}

const FILTER_LABELS: Record<string, string> = {
  all: 'Все', PENDING: 'На проверке', APPROVED: 'Одобрено', REJECTED: 'Отклонено',
}

type StatusFilter = 'all' | ModerationStatusFilter

function AdminPortfolioContent() {
  // Status filter + pagination live in the URL (survive back / reload, shareable).
  const { filters, setFilter } = useFilterParams({
    codecs: {
      status: enumCodec(['all', 'PENDING', 'APPROVED', 'REJECTED'] as const, 'all'),
      page: numberCodec(0),
    },
  })
  const statusFilter: StatusFilter = filters.status
  const page = filters.page
  const [moderateTarget, setModerateTarget] = useState<{ photoId: string; status: ModerationStatus } | null>(null)
  const qc = useQueryClient()
  const actor = useAuthStore((s) => s.user)
  const actorRole = actor?.role ?? ''
  const canModerate = canModeratePortfolio(actorRole)

  const { data: photos, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'portfolio', page, statusFilter],
    queryFn: () =>
      adminApi
        .listPortfolio(page, 50, statusFilter === 'all' ? undefined : statusFilter)
        .then((r) => r.data.data ?? []),
  })

  const moderate = useMutation({
    mutationFn: ({ photoId, status, reason }: { photoId: string; status: ModerationStatus; reason: string }) =>
      adminApi.moderatePhoto(photoId, status, reason),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'portfolio'] })
      toast.success('Статус обновлён')
      setModerateTarget(null)
    },
    onError: (err) => { handleStaffError(err); setModerateTarget(null) },
  })

  function handleFilterChange(f: StatusFilter) {
    // setFilter auto-resets page when changing any non-page key.
    setFilter('status', f)
  }

  if (isError && !photos) return <QueryErrorCard onRetry={() => void refetch()} />

  return (
    <div className="space-y-4">
      <PageHeader title="Портфолио" description="Просмотр и модерация портфолио мастеров" />
      <ModerationQueueBanner />

      {/* Filters */}
      <div className="flex flex-wrap gap-1">
        {(['all', 'PENDING', 'APPROVED', 'REJECTED'] as const).map((f) => (
          <Button
            key={f}
            variant={statusFilter === f ? 'default' : 'outline'}
            size="sm"
            className="rounded-xl h-9"
            onClick={() => handleFilterChange(f)}
          >
            {FILTER_LABELS[f]}
          </Button>
        ))}
      </div>

      {/* Grid */}
      {isLoading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="rounded-2xl border overflow-hidden">
              <div className="aspect-square w-full motion-shimmer" />
              <div className="p-3 space-y-2">
                <div className="h-4 w-24 motion-shimmer" />
                <div className="h-6 w-20 motion-shimmer" />
              </div>
            </div>
          ))}
        </div>
      ) : photos && photos.length > 0 ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {photos.map((photo) => (
            <div key={photo.id} className="rounded-2xl border overflow-hidden bg-white">
              <div className="relative aspect-square overflow-hidden bg-surface-tinted">
                <Image
                  src={photo.thumbnailUrl || photo.url}
                  alt={`Фото мастера ${photo.masterDisplayName}`}
                  fill
                  sizes="(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw"
                  className="object-cover"
                />
              </div>
              <div className="p-3 space-y-2">
                <p className="text-sm font-medium truncate">{photo.masterDisplayName}</p>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center rounded-lg px-2 py-0.5 text-xs font-medium ${STATUS_COLORS[photo.moderationStatus] ?? 'bg-gray-100 text-gray-700'}`}
                  >
                    {photo.moderationStatus}
                  </span>
                  {canModerate && photo.moderationStatus === 'APPROVED' && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="rounded-lg h-9 text-xs text-red-600 border-red-200"
                      onClick={() => setModerateTarget({ photoId: photo.id, status: 'REJECTED' })}
                      disabled={moderate.isPending}
                    >
                      Отклонить
                    </Button>
                  )}
                  {canModerate && photo.moderationStatus !== 'APPROVED' && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="rounded-lg h-9 text-xs text-green-600 border-green-200"
                      onClick={() => setModerateTarget({ photoId: photo.id, status: 'APPROVED' })}
                      disabled={moderate.isPending}
                    >
                      {photo.moderationStatus === 'PENDING' ? 'Одобрить' : 'Восстановить'}
                    </Button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="py-12 text-center text-text-muted">Фото не найдены</div>
      )}

      {/* Pagination */}
      {photos && photos.length > 0 && (
        <div className="flex justify-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page === 0}
            onClick={() => setFilter('page', Math.max(0, page - 1))}
          >
            Назад
          </Button>
          <span className="flex items-center text-sm text-text-muted">
            Страница {page + 1}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={photos.length < 50}
            onClick={() => setFilter('page', page + 1)}
          >
            Далее
          </Button>
        </div>
      )}

      <ReasonDialog
        open={moderateTarget !== null}
        onOpenChange={(v) => { if (!v) setModerateTarget(null) }}
        title={moderateTarget?.status === 'REJECTED' ? 'Отклонить фото' : 'Восстановить фото'}
        description="Укажите причину. Это действие будет записано в аудит."
        actionLabel={moderateTarget?.status === 'REJECTED' ? 'Отклонить' : 'Восстановить'}
        actionVariant={moderateTarget?.status === 'REJECTED' ? 'destructive' : 'default'}
        isPending={moderate.isPending}
        onConfirm={(reason) => {
          if (moderateTarget) moderate.mutate({ ...moderateTarget, reason })
        }}
      />
    </div>
  )
}

export default function AdminPortfolioPage() {
  // useFilterParams reads useSearchParams — needs a Suspense boundary.
  return (
    <Suspense fallback={<div className="p-4" />}>
      <AdminPortfolioContent />
    </Suspense>
  )
}
