'use client'

import { useState } from 'react'
import Image from 'next/image'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminApi, handleStaffError } from '@/lib/admin-api'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ReasonDialog } from '@/components/admin/ReasonDialog'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { toast } from 'sonner'
import type { ModerationStatus } from '@/types/admin'
import { ChevronLeft, ChevronRight, Trash2 } from 'lucide-react'

const STATUS_COLORS: Record<string, string> = {
  APPROVED: 'bg-state-success/10 text-state-success',
  REJECTED: 'bg-state-error/10 text-state-error',
  PENDING: 'bg-state-warning/10 text-state-warning',
}

/**
 * In-profile portfolio gallery — replaces the standalone /portfolio tab for a
 * single master. Browse (click-to-enlarge with prev/next), moderate
 * (approve/reject) and hard-delete with a reason. The master is notified of a
 * deletion server-side.
 */
export function AdminPortfolioGallery({
  masterId,
  canModerate,
}: {
  masterId: string
  canModerate: boolean
}) {
  const qc = useQueryClient()
  const [moderateTarget, setModerateTarget] = useState<{ photoId: string; status: ModerationStatus } | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)

  const { data: photos } = useQuery({
    queryKey: ['admin', 'master-portfolio', masterId],
    queryFn: () => adminApi.getMasterPortfolio(masterId).then((r) => r.data.data ?? []),
  })

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['admin', 'master-portfolio', masterId] })
    qc.invalidateQueries({ queryKey: ['admin', 'user'] })
  }

  const moderate = useMutation({
    mutationFn: ({ photoId, status, reason }: { photoId: string; status: ModerationStatus; reason: string }) =>
      adminApi.moderatePhoto(photoId, status, reason),
    onSuccess: () => { invalidate(); toast.success('Статус обновлён'); setModerateTarget(null) },
    onError: (err) => { handleStaffError(err); setModerateTarget(null) },
  })

  const remove = useMutation({
    mutationFn: ({ photoId, reason }: { photoId: string; reason: string }) =>
      adminApi.deletePortfolioPhoto(masterId, photoId, reason),
    onSuccess: () => { invalidate(); toast.success('Фото удалено'); setDeleteTarget(null); setLightboxIndex(null) },
    onError: (err) => { handleStaffError(err); setDeleteTarget(null) },
  })

  const list = photos ?? []

  return (
    <Card variant="flat" className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="font-semibold">Портфолио</p>
        <span className="text-xs text-text-muted">{list.length} фото</span>
      </div>

      {list.length === 0 ? (
        <p className="text-sm text-text-muted">Нет фотографий</p>
      ) : (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
          {list.map((photo, i) => (
            <button
              key={photo.id}
              type="button"
              onClick={() => setLightboxIndex(i)}
              className="relative aspect-square overflow-hidden rounded-lg bg-surface-tinted ring-1 ring-border-rest"
              aria-label={`Открыть фото ${i + 1}`}
            >
              <Image
                src={photo.thumbnailUrl || photo.url}
                alt={`Фото ${i + 1}`}
                fill
                sizes="(min-width: 768px) 20vw, 33vw"
                className="object-cover"
              />
              {photo.moderationStatus !== 'APPROVED' && (
                <span
                  className={`absolute left-1 top-1 rounded px-1 text-2xs font-medium ${STATUS_COLORS[photo.moderationStatus] ?? 'bg-muted text-foreground/60'}`}
                >
                  {photo.moderationStatus}
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      {/* Lightbox: full image + prev/next + moderate/delete */}
      {lightboxIndex !== null && list[lightboxIndex] && ((idx: number, current: typeof list[number]) => (
        <Dialog open onOpenChange={(v) => { if (!v) setLightboxIndex(null) }}>
          <DialogContent className="max-w-2xl">
            <DialogTitle className="sr-only">Фото портфолио</DialogTitle>
            <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-black/5">
              <Image
                src={current.url}
                alt={`Фото ${idx + 1}`}
                fill
                sizes="(min-width: 768px) 640px, 100vw"
                className="object-contain"
              />
              {list.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Предыдущее"
                    className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-card/80 p-2 shadow"
                    onClick={() => setLightboxIndex((p) => p == null ? p : (p - 1 + list.length) % list.length)}
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <button
                    type="button"
                    aria-label="Следующее"
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-card/80 p-2 shadow"
                    onClick={() => setLightboxIndex((p) => p == null ? p : (p + 1) % list.length)}
                  >
                    <ChevronRight size={18} />
                  </button>
                </>
              )}
            </div>
            <div className="flex items-center justify-between gap-2 pt-2">
              <span className="text-xs text-text-muted">
                {idx + 1} / {list.length} · {current.moderationStatus}
              </span>
              {canModerate && (
                <div className="flex gap-2">
                  {current.moderationStatus === 'APPROVED' ? (
                    <Button variant="outline" size="sm" className="h-9 text-xs text-state-error border-state-error/30"
                      disabled={moderate.isPending}
                      onClick={() => setModerateTarget({ photoId: current.id, status: 'REJECTED' })}>
                      Отклонить
                    </Button>
                  ) : (
                    <Button variant="outline" size="sm" className="h-9 text-xs text-state-success border-state-success/30"
                      disabled={moderate.isPending}
                      onClick={() => setModerateTarget({ photoId: current.id, status: 'APPROVED' })}>
                      {current.moderationStatus === 'PENDING' ? 'Одобрить' : 'Восстановить'}
                    </Button>
                  )}
                  <Button variant="outline" size="sm" className="h-9 text-xs text-state-error border-state-error/30"
                    disabled={remove.isPending}
                    onClick={() => setDeleteTarget(current.id)}>
                    <Trash2 size={14} className="mr-1" /> Удалить
                  </Button>
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>
      ))(lightboxIndex, list[lightboxIndex]!)}

      <ReasonDialog
        open={moderateTarget !== null}
        onOpenChange={(v) => { if (!v) setModerateTarget(null) }}
        title={moderateTarget?.status === 'REJECTED' ? 'Отклонить фото' : 'Восстановить фото'}
        description="Укажите причину. Это действие будет записано в аудит."
        actionLabel={moderateTarget?.status === 'REJECTED' ? 'Отклонить' : 'Восстановить'}
        actionVariant={moderateTarget?.status === 'REJECTED' ? 'destructive' : 'default'}
        isPending={moderate.isPending}
        onConfirm={(reason) => { if (moderateTarget) moderate.mutate({ ...moderateTarget, reason }) }}
      />

      <ReasonDialog
        open={deleteTarget !== null}
        onOpenChange={(v) => { if (!v) setDeleteTarget(null) }}
        title="Удалить фото"
        description="Фото будет удалено безвозвратно (вместе с файлом). Мастеру придёт уведомление с причиной."
        actionLabel="Удалить"
        actionVariant="destructive"
        isPending={remove.isPending}
        onConfirm={(reason) => { if (deleteTarget) remove.mutate({ photoId: deleteTarget, reason }) }}
      />
    </Card>
  )
}
