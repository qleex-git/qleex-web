'use client'

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminApi } from '@/lib/admin-api'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import { QueryErrorCard } from '@/components/admin/QueryErrorCard'
import { toast } from 'sonner'
import type { ModerationStatus } from '@/types/admin'

const STATUS_COLORS: Record<string, string> = {
  APPROVED: 'bg-green-100 text-green-700',
  REJECTED: 'bg-red-100 text-red-700',
}

type StatusFilter = 'all' | ModerationStatus

export default function AdminPortfolioPage() {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [page, setPage] = useState(0)
  const qc = useQueryClient()

  const { data: photos, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'portfolio', page, statusFilter],
    queryFn: () =>
      adminApi
        .listPortfolio(page, 50, statusFilter === 'all' ? undefined : statusFilter)
        .then((r) => r.data.data ?? []),
  })

  const moderate = useMutation({
    mutationFn: ({ photoId, status }: { photoId: string; status: ModerationStatus }) =>
      adminApi.moderatePhoto(photoId, status),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'portfolio'] })
      toast.success('Статус обновлён')
    },
    onError: () => toast.error('Ошибка'),
  })

  function handleFilterChange(f: StatusFilter) {
    setStatusFilter(f)
    setPage(0)
  }

  if (isError && !photos) return <QueryErrorCard onRetry={() => void refetch()} />

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Портфолио</h1>
        <p className="text-sm text-muted-foreground">Просмотр и модерация портфолио мастеров</p>
      </div>

      {/* Filters */}
      <div className="flex gap-1">
        {(['all', 'APPROVED', 'REJECTED'] as const).map((f) => (
          <Button
            key={f}
            variant={statusFilter === f ? 'default' : 'outline'}
            size="sm"
            className="rounded-xl h-9"
            onClick={() => handleFilterChange(f)}
          >
            {f === 'all' ? 'Все' : f === 'APPROVED' ? 'Одобрено' : 'Отклонено'}
          </Button>
        ))}
      </div>

      {/* Grid */}
      {isLoading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="rounded-2xl border overflow-hidden">
              <Skeleton className="aspect-square w-full" />
              <div className="p-3 space-y-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-6 w-20" />
              </div>
            </div>
          ))}
        </div>
      ) : photos && photos.length > 0 ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {photos.map((photo) => (
            <div key={photo.id} className="rounded-2xl border overflow-hidden bg-card">
              <div className="aspect-square overflow-hidden bg-muted">
                <img
                  src={photo.thumbnailUrl || photo.url}
                  alt={`Фото мастера ${photo.masterDisplayName}`}
                  className="w-full h-full object-cover"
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
                  {photo.moderationStatus === 'APPROVED' ? (
                    <Button
                      variant="outline"
                      size="sm"
                      className="rounded-lg h-7 text-xs text-red-600 border-red-200"
                      onClick={() => moderate.mutate({ photoId: photo.id, status: 'REJECTED' })}
                      disabled={moderate.isPending}
                    >
                      Отклонить
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      className="rounded-lg h-7 text-xs text-green-600 border-green-200"
                      onClick={() => moderate.mutate({ photoId: photo.id, status: 'APPROVED' })}
                      disabled={moderate.isPending}
                    >
                      Восстановить
                    </Button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="py-12 text-center text-muted-foreground">Фото не найдены</div>
      )}

      {/* Pagination */}
      {photos && photos.length > 0 && (
        <div className="flex justify-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
          >
            Назад
          </Button>
          <span className="flex items-center text-sm text-muted-foreground">
            Страница {page + 1}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={photos.length < 50}
            onClick={() => setPage((p) => p + 1)}
          >
            Далее
          </Button>
        </div>
      )}
    </div>
  )
}
