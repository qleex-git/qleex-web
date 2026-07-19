'use client'

import { useRef, useState } from 'react'
import Image from 'next/image'
import { Camera, Upload, Trash2, Loader2 } from 'lucide-react'
import { useVisitPhotos, useUploadVisitPhoto, useDeleteVisitPhoto } from '@/hooks/useVisitPhotos'
import { ConfirmDestructiveDialog } from '@/components/shared/ConfirmDestructiveDialog'
import { cn } from '@/lib/utils'
import type { VisitPhoto } from '@/types/api'

interface ClientCardPhotosTabProps {
  clientId: string
  bookingId?: string
}

export function ClientCardPhotosTab({ clientId, bookingId }: ClientCardPhotosTabProps) {
  const { data: photos, isLoading } = useVisitPhotos(clientId, bookingId)
  const upload = useUploadVisitPhoto()
  const remove = useDeleteVisitPhoto()
  // Two-step delete — the ✕ opens a confirm instead of deleting on the first tap.
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)

  const beforePhotos = photos?.filter(p => p.type === 'BEFORE') ?? []
  const afterPhotos = photos?.filter(p => p.type === 'AFTER') ?? []

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 gap-3">
        <div className="aspect-[3/4] rounded-xl bg-muted animate-pulse" />
        <div className="aspect-[3/4] rounded-xl bg-muted animate-pulse" />
      </div>
    )
  }

  if (!photos || photos.length === 0) {
    if (!bookingId) {
      return (
        <div className="flex flex-col items-center py-10 text-center">
          <Camera size={32} className="mb-3 text-foreground/20" />
          <p className="text-[14px] font-medium text-foreground/50">Нет фото визитов</p>
          <p className="mt-1 text-[12px] text-foreground/30">Выберите конкретный визит чтобы добавить фото</p>
        </div>
      )
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <PhotoSlot
          label="До"
          photos={beforePhotos}
          type="BEFORE"
          clientId={clientId}
          bookingId={bookingId}
          uploading={upload.isPending}
          onUpload={(file) => bookingId && upload.mutate({ clientId, bookingId, type: 'BEFORE', file })}
          onDelete={(photoId) => setDeleteTarget(photoId)}
          deleting={remove.isPending && remove.variables?.photoId === beforePhotos[beforePhotos.length - 1]?.id}
        />
        <PhotoSlot
          label="После"
          photos={afterPhotos}
          type="AFTER"
          clientId={clientId}
          bookingId={bookingId}
          uploading={upload.isPending}
          onUpload={(file) => bookingId && upload.mutate({ clientId, bookingId, type: 'AFTER', file })}
          onDelete={(photoId) => setDeleteTarget(photoId)}
          deleting={remove.isPending && remove.variables?.photoId === afterPhotos[afterPhotos.length - 1]?.id}
        />
      </div>

      <ConfirmDestructiveDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null) }}
        title="Удалить фото?"
        description="Фото визита будет удалено без возможности восстановления."
        confirmLabel="Удалить"
        pendingLabel="Удаляем…"
        pending={remove.isPending}
        onConfirm={() => {
          if (deleteTarget) {
            remove.mutate({ clientId, photoId: deleteTarget }, { onSuccess: () => setDeleteTarget(null) })
          }
        }}
        testId="visit-photo-delete-confirm"
      />
    </div>
  )
}

function PhotoSlot({
  label, photos, bookingId, uploading, onUpload, onDelete, deleting,
}: {
  label: string
  photos: VisitPhoto[]
  type: 'BEFORE' | 'AFTER'
  clientId: string
  bookingId?: string
  uploading: boolean
  onUpload: (file: File) => void
  onDelete: (photoId: string) => void
  deleting: boolean
}) {
  const inputRef = useRef<HTMLInputElement>(null)

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) onUpload(file)
    e.target.value = ''
  }

  const latestPhoto = photos[photos.length - 1]

  return (
    <div>
      <p className="mb-1.5 text-[12px] font-semibold text-foreground/60">{label}</p>
      {latestPhoto?.photoUrl ? (
        <div className="group relative overflow-hidden rounded-xl">
          {/* F101: 3:4 thumbnail in client card. */}
          <Image
            src={latestPhoto.photoUrl}
            alt={label}
            width={300}
            height={400}
            sizes="(min-width: 640px) 300px, 50vw"
            className="aspect-[3/4] w-full object-cover"
          />
          <div className="absolute inset-0 flex items-center justify-center gap-2 bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
            <button
              aria-label="Заменить фото"
              onClick={() => inputRef.current?.click()}
              disabled={uploading || !bookingId}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-foreground transition-colors hover:bg-card"
            >
              {uploading ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
            </button>
            <button
              aria-label="Удалить фото"
              onClick={() => onDelete(latestPhoto.id)}
              disabled={deleting}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-state-error transition-colors hover:bg-card"
            >
              <Trash2 size={16} />
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => inputRef.current?.click()}
          disabled={uploading || !bookingId}
          className={cn(
            'flex aspect-[3/4] w-full flex-col items-center justify-center rounded-xl border-2 border-dashed transition-colors',
            bookingId
              ? 'border-border-rest hover:border-primary hover:bg-primary/5 cursor-pointer'
              : 'border-border-rest/50 cursor-not-allowed opacity-50',
          )}
        >
          {uploading ? (
            <Loader2 size={20} className="animate-spin text-primary" />
          ) : (
            <>
              <Camera size={24} className="mb-1.5 text-foreground/20" />
              <span className="text-[12px] text-foreground/40">Добавить</span>
            </>
          )}
        </button>
      )}
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" aria-label="Загрузить фото" className="hidden" onChange={handleFileSelect} />
    </div>
  )
}
