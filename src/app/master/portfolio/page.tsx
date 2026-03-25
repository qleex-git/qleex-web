'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { mastersApi } from '@/lib/api'
import { PageHeader } from '@/components/layout/PageHeader'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import { ImageUpload } from '@/components/ui/ImageUpload'
import { toast } from 'sonner'
import { handleMutationError } from '@/lib/handle-mutation-error'
import { Trash2, ImageIcon, ShieldX } from 'lucide-react'
import Image from 'next/image'
import { useUpload } from '@/hooks/useUpload'

export default function MasterPortfolioPage() {
  const qc = useQueryClient()
  const { upload, isUploading, error: uploadError } = useUpload()

  const { data: profile, isLoading } = useQuery({
    queryKey: ['master', 'me'],
    queryFn: () => mastersApi.getMyProfile().then((r) => r.data.data),
  })

  const add = useMutation({
    mutationFn: async (file: File) => {
      const { publicUrl, key } = await upload(file)
      return mastersApi.addPortfolioPhoto({
        url: publicUrl,
        storageKey: key,
        sortOrder: (profile?.portfolio.length ?? 0) + 1,
      })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['master', 'me'] })
      toast.success('Фото добавлено — обработка займёт несколько секунд')
    },
    onError: (err) => handleMutationError(err),
  })

  const remove = useMutation({
    mutationFn: (id: string) => mastersApi.deletePortfolioPhoto(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['master', 'me'] })
      toast.success('Фото удалено')
    },
    onError: (err) => handleMutationError(err),
  })

  const photos = profile?.portfolio ?? []
  const canAdd = photos.length < 20

  return (
    <div className="space-y-6">
      <PageHeader title="Портфолио" description={`${photos.length} / 20 фото`} />

      {/* Upload area */}
      {canAdd && (
        <div className="rounded-2xl border bg-card p-4 space-y-3">
          <h2 className="font-medium text-sm">Добавить фото</h2>
          <ImageUpload
            onUpload={(file) => add.mutate(file)}
            isUploading={isUploading || add.isPending}
            error={uploadError}
            disabled={add.isPending}
          />
        </div>
      )}

      {/* Grid */}
      {isLoading ? (
        <div className="grid grid-cols-3 gap-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="aspect-square rounded-2xl" />
          ))}
        </div>
      ) : photos.length === 0 ? (
        <div className="py-16 text-center text-muted-foreground space-y-2">
          <ImageIcon size={40} className="mx-auto opacity-30" />
          <p>Нет фото. Добавьте первое!</p>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          {photos.map((photo, i) => (
            <div key={photo.id} className="relative aspect-square rounded-2xl overflow-hidden bg-muted group">
              <Image
                src={photo.thumbnailUrl ?? photo.url}
                alt=""
                fill
                sizes="(max-width: 768px) 33vw, 256px"
                className="object-cover"
                priority={i < 3}
              />
              {photo.moderationStatus === 'REJECTED' && (
                <div className="absolute inset-0 bg-destructive/20 flex items-end p-1.5">
                  <span className="flex items-center gap-1 rounded-lg bg-destructive/90 px-2 py-0.5 text-[10px] font-medium text-white">
                    <ShieldX size={10} />
                    Отклонено
                  </span>
                </div>
              )}
              <div className="absolute inset-0 bg-black/40 md:opacity-0 md:group-hover:opacity-100 transition-opacity flex items-start justify-end p-1.5">
                <Button
                  size="icon"
                  variant="destructive"
                  className="size-11 rounded-xl"
                  aria-label="Удалить фото"
                  onClick={() => remove.mutate(photo.id)}
                  disabled={remove.isPending}
                >
                  <Trash2 size={14} />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
