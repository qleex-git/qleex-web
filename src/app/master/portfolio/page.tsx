'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { mastersApi } from '@/lib/api'
import { PageHeader } from '@/components/layout/PageHeader'
import { ImageUpload } from '@/components/ui/ImageUpload'
import { toast } from 'sonner'
import { handleMutationError } from '@/lib/handle-mutation-error'
import { Trash2, ImageIcon, ShieldX } from 'lucide-react'
import Image from 'next/image'
import { useUpload } from '@/hooks/useUpload'

const MAX_PHOTOS = 20

export default function MasterPortfolioPage() {
  const qc = useQueryClient()
  const { upload, isUploading, error: uploadError } = useUpload()
  const [batch, setBatch] = useState<{ done: number; total: number } | null>(null)

  const { data: profile, isLoading } = useQuery({
    queryKey: ['master', 'me'],
    queryFn: () => mastersApi.getMyProfile().then((r) => r.data.data),
    staleTime: 30_000,
  })

  const add = useMutation({
    mutationFn: async (file: File) => {
      const { publicUrl, key } = await upload(file)
      return mastersApi.addPortfolioPhoto({
        url: publicUrl, storageKey: key, sortOrder: (profile?.portfolio.length ?? 0) + 1,
      })
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['master', 'me'] }); toast.success('Фото добавлено — обработка займёт несколько секунд') },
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
    if (ok > 0) toast.success(`Добавлено фото: ${ok} — обработка займёт несколько секунд`)
  }

  const remove = useMutation({
    mutationFn: (id: string) => mastersApi.deletePortfolioPhoto(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['master', 'me'] }); toast.success('Фото удалено') },
    onError: (err) => handleMutationError(err),
  })

  const photos = profile?.portfolio ?? []
  const canAdd = photos.length < MAX_PHOTOS

  return (
    <div className="space-y-6">
      <PageHeader title="Портфолио" description={`${photos.length} / ${MAX_PHOTOS} фото`} />

      {/* Upload area */}
      {canAdd && (
        <div className="rounded-2xl border border-border-rest bg-white p-5 space-y-3">
          <h2 className="text-[14px] font-medium text-foreground">Добавить фото работ</h2>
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
            <p className="text-[13px] text-muted-foreground" aria-live="polite">
              Загрузка {batch.done} из {batch.total}…
            </p>
          )}
        </div>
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
          <p className="font-display text-lg font-semibold text-foreground">Нет фото</p>
          <p className="mt-1.5 text-[14px] text-muted-foreground">Добавьте первое фото в портфолио</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {photos.map((photo, i) => (
            <div key={photo.id} className="relative aspect-square overflow-hidden rounded-2xl bg-surface-tinted group">
              <Image
                src={photo.thumbnailUrl ?? photo.url}
                alt=""
                fill
                sizes="(max-width: 640px) 50vw, (max-width: 768px) 33vw, 256px"
                className="object-cover"
                priority={i < 3}
              />
              {photo.moderationStatus === 'REJECTED' && (
                <div className="absolute inset-0 bg-state-error/20 flex items-end p-1.5">
                  <span className="flex items-center gap-1 rounded-lg bg-state-error/90 px-2 py-0.5 text-[10px] font-medium text-white">
                    <ShieldX size={10} /> Отклонено
                  </span>
                </div>
              )}
              <div className="absolute inset-0 bg-black/40 md:opacity-0 md:group-hover:opacity-100 transition-opacity flex items-start justify-end p-1.5">
                <button
                  aria-label="Удалить фото"
                  onClick={() => remove.mutate(photo.id)}
                  disabled={remove.isPending}
                  className="flex size-10 items-center justify-center rounded-xl bg-state-error text-white transition-colors hover:bg-state-error/90 disabled:opacity-50"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
