'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Card } from '@/components/ui/card'
import { useState } from 'react'
import { mastersApi } from '@/lib/api'
import { PageHeader } from '@/components/layout/PageHeader'
import { ImageUpload } from '@/components/ui/ImageUpload'
import { toast } from 'sonner'
import { handleMutationError } from '@/lib/handle-mutation-error'
import { Trash2, ImageIcon, ShieldX, GripVertical } from 'lucide-react'
import Image from 'next/image'
import { useUpload } from '@/hooks/useUpload'
import { revalidatePublicProfile } from '@/lib/revalidate-profile'
import { ConfirmDestructiveDialog } from '@/components/shared/ConfirmDestructiveDialog'
import {
  DndContext, closestCenter, DragEndEvent, PointerSensor, KeyboardSensor, useSensor, useSensors,
} from '@dnd-kit/core'
import { SortableContext, rectSortingStrategy, useSortable, arrayMove, sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { MasterProfile, PortfolioPhoto, MasterService } from '@/types/api'

const MAX_PHOTOS = 20

export default function MasterPortfolioPage() {
  const qc = useQueryClient()
  const { upload, isUploading, error: uploadError } = useUpload()
  const [batch, setBatch] = useState<{ done: number; total: number } | null>(null)
  // Two-step delete: the corner ✕ opens this confirmation instead of deleting
  // outright, so a stray tap (mobile) or misclick (desktop) can't drop a photo.
  const [deleteTarget, setDeleteTarget] = useState<PortfolioPhoto | null>(null)

  const { data: profile, isLoading } = useQuery({
    queryKey: ['master', 'me'],
    queryFn: () => mastersApi.getMyProfile().then((r) => r.data.data),
    staleTime: 30_000,
  })

  // Read the slug from the live cache at call time rather than the render-time
  // `profile` closure — keeps revalidation correct even if the slug changed
  // since this page rendered.
  const revalidateMine = () => revalidatePublicProfile(qc.getQueryData<MasterProfile>(['master', 'me'])?.slug)

  const add = useMutation({
    mutationFn: async (file: File) => {
      const { publicUrl, key } = await upload(file)
      return mastersApi.addPortfolioPhoto({
        url: publicUrl, storageKey: key, sortOrder: (profile?.portfolio.length ?? 0) + 1,
      })
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['master', 'me'] }); revalidateMine(); toast.success('Фото добавлено — обработка займёт несколько секунд') },
    onError: (err) => handleMutationError(err),
  })

  // Batch upload: several work photos at once. Uploaded sequentially so sortOrder
  // stays stable and S3/backend aren't hammered. Respects the 20-photo cap and
  // surfaces per-file failures without aborting the rest.
  const addMany = async (files: File[]) => {
    const current = profile?.portfolio.length ?? 0
    const slots = MAX_PHOTOS - current
    const picked = files.slice(0, Math.max(0, slots))
    if (picked.length < files.length) {
      toast.warning(`Лимит ${MAX_PHOTOS} фото — загружаем ${picked.length} из ${files.length}`)
    }
    if (!picked.length) return
    setBatch({ done: 0, total: picked.length })
    let ok = 0
    for (let i = 0; i < picked.length; i++) {
      const file = picked[i]
      if (!file) continue
      try {
        const { publicUrl, key } = await upload(file)
        await mastersApi.addPortfolioPhoto({ url: publicUrl, storageKey: key, sortOrder: current + i + 1 })
        ok++
      } catch (err) {
        handleMutationError(err)
      }
      setBatch({ done: i + 1, total: picked.length })
    }
    setBatch(null)
    qc.invalidateQueries({ queryKey: ['master', 'me'] })
    if (ok > 0) { revalidateMine(); toast.success(`Добавлено фото: ${ok} — обработка займёт несколько секунд`) }
  }

  const remove = useMutation({
    mutationFn: (id: string) => mastersApi.deletePortfolioPhoto(id),
    // Close the confirm dialog only on success; on error it stays open (the
    // error toast fires) so the master can retry or cancel.
    onSuccess: () => { setDeleteTarget(null); qc.invalidateQueries({ queryKey: ['master', 'me'] }); revalidateMine(); toast.success('Фото удалено') },
    onError: (err) => handleMutationError(err),
  })

  // Drag-to-reorder — optimistic cache flip mirrors the services page so the new
  // order shows instantly; rolls back + re-fetches on error.
  const reorder = useMutation({
    mutationFn: (ids: string[]) => mastersApi.reorderPortfolio(ids),
    onMutate: async (ids) => {
      await qc.cancelQueries({ queryKey: ['master', 'me'] })
      const prev = qc.getQueryData<MasterProfile>(['master', 'me'])
      qc.setQueryData<MasterProfile | undefined>(['master', 'me'], (old) => {
        if (!old?.portfolio) return old
        const map = new Map(old.portfolio.map((p) => [p.id, p]))
        // If the cache drifted (concurrent delete/reorder) and an id is missing,
        // skip the optimistic flip rather than spread `undefined` — onSettled
        // re-fetches the truth anyway.
        if (!ids.every((id) => map.has(id))) return old
        return { ...old, portfolio: ids.map((id, i) => ({ ...map.get(id)!, sortOrder: i })) }
      })
      return { prev }
    },
    onError: (_e: unknown, _ids: string[], ctx: { prev?: MasterProfile } | undefined) => {
      if (ctx?.prev) qc.setQueryData(['master', 'me'], ctx.prev)
      toast.error('Не удалось изменить порядок')
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['master', 'me'] }),
    onSuccess: () => revalidateMine(),
  })

  // Shoppable portfolio — link a work photo to a service so a tapped result
  // photo preselects that service in the public booking flow (backend ready:
  // updatePortfolioPhoto + PortfolioPhotoDto.serviceId/serviceTitle).
  const linkService = useMutation({
    mutationFn: ({ photoId, serviceId }: { photoId: string; serviceId?: string }) =>
      mastersApi.updatePortfolioPhoto(photoId, serviceId),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['master', 'me'] }); revalidateMine(); toast.success('Услуга обновлена') },
    onError: (err) => handleMutationError(err),
  })

  const sensors = useSensors(
    // distance:8 so a tap (delete) or a scroll never starts a drag.
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const photos = profile?.portfolio ?? []
  const services = (profile?.services ?? []).filter((s) => s.active)
  const canAdd = photos.length < MAX_PHOTOS
  const canReorder = photos.length > 1

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (!over || active.id === over.id) return
    // A delete in flight means the cache (and thus `photos`) may still include a
    // row the server has already removed — reordering now would PUT a stale id.
    // Ignore the drag until the delete settles and the list refetches.
    if (remove.isPending) return
    const oldIndex = photos.findIndex((p) => p.id === active.id)
    const newIndex = photos.findIndex((p) => p.id === over.id)
    if (oldIndex < 0 || newIndex < 0) return
    reorder.mutate(arrayMove(photos, oldIndex, newIndex).map((p) => p.id))
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Портфолио" description={`${photos.length} / ${MAX_PHOTOS} фото`} />

      {/* Upload area */}
      {canAdd && (
        <Card variant="flat" padding="md" className="space-y-3">
          <h2 className="text-sm font-medium text-foreground">Добавить фото работ</h2>
          <ImageUpload
            multiple
            maxFiles={MAX_PHOTOS - photos.length}
            onUpload={(file) => add.mutate(file)}
            onUploadMany={addMany}
            isUploading={isUploading || add.isPending || batch != null}
            error={uploadError}
            disabled={add.isPending || batch != null}
          />
          {batch != null && (
            <p className="text-sm text-muted-foreground" aria-live="polite">
              Загрузка {batch.done} из {batch.total}…
            </p>
          )}
        </Card>
      )}

      {/* Grid */}
      {isLoading ? (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="aspect-square rounded-2xl motion-shimmer" />
          ))}
        </div>
      ) : photos.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-surface-tinted">
            <ImageIcon size={24} className="text-primary" />
          </div>
          <p className="font-display text-xl font-semibold text-foreground">Нет фото</p>
          <p className="mt-1.5 text-sm text-muted-foreground">Добавьте первое фото в портфолио</p>
        </div>
      ) : (
        <>
          {canReorder && (
            <p className="text-xs text-muted-foreground">Перетащите фото за уголок, чтобы изменить порядок — первое видят клиенты в каталоге.</p>
          )}
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={photos.map((p) => p.id)} strategy={rectSortingStrategy}>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {photos.map((photo, i) => (
                  <SortablePhoto
                    key={photo.id}
                    photo={photo}
                    priority={i < 3}
                    showHandle={canReorder}
                    services={services}
                    onLinkService={(serviceId) => linkService.mutate({ photoId: photo.id, serviceId })}
                    onDelete={() => setDeleteTarget(photo)}
                    deleting={remove.isPending && remove.variables === photo.id}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        </>
      )}

      <ConfirmDestructiveDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null) }}
        title="Удалить фото?"
        description="Фото будет удалено из портфолио без возможности восстановления."
        confirmLabel="Удалить"
        pendingLabel="Удаляем…"
        pending={remove.isPending}
        onConfirm={() => { if (deleteTarget) remove.mutate(deleteTarget.id) }}
        testId="portfolio-delete-confirm"
      />
    </div>
  )
}

function SortablePhoto({ photo, priority, showHandle, services, onLinkService, onDelete, deleting }: {
  photo: PortfolioPhoto
  priority: boolean
  showHandle: boolean
  services: MasterService[]
  onLinkService: (serviceId: string | undefined) => void
  onDelete: () => void
  deleting: boolean
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: photo.id })
  const style = { transform: CSS.Transform.toString(transform), transition }
  return (
    <div
      ref={setNodeRef}
      style={style}
      data-testid={`portfolio-photo-${photo.id}`}
      className={`relative aspect-square overflow-hidden rounded-2xl bg-surface-tinted group ${isDragging ? 'z-10 opacity-80 ring-2 ring-primary' : ''}`}
    >
      <Image
        src={photo.thumbnailUrl ?? photo.url}
        alt=""
        fill
        sizes="(max-width: 640px) 50vw, (max-width: 768px) 33vw, 256px"
        className="object-cover"
        priority={priority}
      />
      {photo.moderationStatus === 'REJECTED' && (
        <div className="absolute inset-0 bg-state-error/20 flex items-end p-1.5 pointer-events-none">
          <span className="flex items-center gap-1 rounded-lg bg-state-error-solid/90 px-2 py-0.5 text-2xs font-medium text-white">
            <ShieldX size={10} /> Отклонено
          </span>
        </div>
      )}

      {/* Drag handle (top-left) — always visible on mobile, hover/focus on desktop. */}
      {showHandle && (
        <button
          {...attributes}
          {...listeners}
          aria-label="Перетащить фото"
          className="absolute left-1.5 top-1.5 flex size-9 [@media(pointer:coarse)]:size-11 cursor-grab touch-none items-center justify-center rounded-xl bg-black/55 text-white backdrop-blur-sm transition-all hover:bg-black/70 active:cursor-grabbing md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
        >
          <GripVertical size={14} />
        </button>
      )}

      {/* Compact corner delete: always visible on mobile (no full-image dimming),
          reveal-on-hover/focus on desktop. */}
      <button
        aria-label="Удалить фото"
        onClick={onDelete}
        disabled={deleting}
        className="absolute right-1.5 top-1.5 flex size-9 [@media(pointer:coarse)]:size-11 items-center justify-center rounded-xl bg-black/55 text-white backdrop-blur-sm transition-all hover:bg-state-error-solid md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100 disabled:opacity-50"
      >
        <Trash2 size={14} />
      </button>

      {/* Shoppable link — tag this photo to a service (shows a "Записаться" chip publicly) */}
      {services.length > 0 && (
        <select
          aria-label="Привязать услугу к фото"
          value={photo.serviceId ?? ''}
          onChange={(e) => onLinkService(e.target.value || undefined)}
          // Stop @dnd-kit's PointerSensor from capturing the tap and starting a
          // drag instead of opening the native picker (documented dnd-kit pattern).
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute inset-x-1.5 bottom-1.5 max-w-[calc(100%-0.75rem)] truncate rounded-lg border-0 bg-black/60 px-2 py-1 text-xs text-white backdrop-blur-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
        >
          <option value="">Без услуги</option>
          {services.map((s) => (
            <option key={s.id} value={s.id}>{s.title}</option>
          ))}
        </select>
      )}
    </div>
  )
}
