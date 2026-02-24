'use client'

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { mastersApi } from '@/lib/api'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { toast } from 'sonner'
import { Plus, Trash2, ImageIcon } from 'lucide-react'
import Image from 'next/image'

export default function MasterPortfolioPage() {
  const qc = useQueryClient()
  const [url, setUrl] = useState('')

  const { data: profile, isLoading } = useQuery({
    queryKey: ['master', 'me'],
    queryFn: () => mastersApi.getMyProfile().then((r) => r.data.data),
  })

  const add = useMutation({
    mutationFn: () => mastersApi.addPortfolioPhoto({ url, sortOrder: (profile?.portfolio.length ?? 0) + 1 }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['master', 'me'] })
      setUrl('')
      toast.success('Фото добавлено')
    },
    onError: () => toast.error('Ошибка добавления'),
  })

  const remove = useMutation({
    mutationFn: (id: string) => mastersApi.deletePortfolioPhoto(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['master', 'me'] })
      toast.success('Фото удалено')
    },
    onError: () => toast.error('Ошибка удаления'),
  })

  const photos = profile?.portfolio ?? []
  const canAdd = photos.length < 20

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Портфолио</h1>
        <p className="text-sm text-muted-foreground mt-1">{photos.length} / 20 фото</p>
      </div>

      {/* Add photo */}
      {canAdd && (
        <div className="rounded-2xl border bg-card p-4 space-y-3">
          <h2 className="font-medium text-sm">Добавить фото по URL</h2>
          <div className="flex gap-2">
            <Input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://example.com/photo.jpg"
              className="rounded-xl flex-1"
            />
            <Button
              onClick={() => add.mutate()}
              disabled={!url.trim() || add.isPending}
              className="rounded-xl gap-1.5 shrink-0"
            >
              <Plus size={16} />
              Добавить
            </Button>
          </div>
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
          {photos.map((photo) => (
            <div key={photo.id} className="relative aspect-square rounded-2xl overflow-hidden bg-muted group">
              <Image
                src={photo.url}
                alt={photo.caption ?? ''}
                fill
                className="object-cover"
              />
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <Button
                  size="icon"
                  variant="destructive"
                  className="h-8 w-8 rounded-xl"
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
