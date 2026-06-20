'use client'

import { useState, useEffect, useRef, useMemo } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import Image from 'next/image'
import { ImagePlus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { StarRating } from '@/components/shared/StarRating'
import { reviewsApi } from '@/lib/api'
import { uploadReviewPhoto, validateImageFile } from '@/lib/upload-api'
import { hapticSuccess } from '@/lib/haptics'
import { track } from '@/lib/analytics'

const MAX_REVIEW_PHOTOS = 5 // keep in sync with backend MAX_REVIEW_PHOTOS

export function ReviewForm({
  bookingId,
  onSuccess,
}: {
  bookingId: string
  onSuccess: (rating?: number) => void
}) {
  const [rating, setRating] = useState(0)
  const [text, setText] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const qc = useQueryClient()
  const reviewTrackedRef = useRef<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  // Re-entrancy guard: `mutation.isPending` flips async, so a fast double-tap can
  // fire two mutate() calls (two uploads + a duplicate-review attempt) before the
  // button disables. Mirrors the booking flow's confirmingRef.
  const submittingRef = useRef(false)

  // Object-URL previews — created/revoked alongside `files` to avoid leaks.
  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files])
  useEffect(() => () => { previews.forEach((u) => URL.revokeObjectURL(u)) }, [previews])

  useEffect(() => {
    if (bookingId && reviewTrackedRef.current !== bookingId) {
      reviewTrackedRef.current = bookingId
      track('review_started', { bookingId })
    }
  }, [bookingId])

  function handlePick(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? [])
    e.target.value = '' // allow re-picking the same file after a remove
    if (!picked.length) return
    const slots = MAX_REVIEW_PHOTOS - files.length
    const accepted: File[] = []
    for (const f of picked.slice(0, Math.max(0, slots))) {
      const err = validateImageFile(f)
      if (err) { toast.error(err); continue }
      accepted.push(f)
    }
    if (picked.length > slots) toast.warning(`Можно добавить до ${MAX_REVIEW_PHOTOS} фото`)
    if (accepted.length) setFiles((prev) => [...prev, ...accepted])
  }

  const mutation = useMutation({
    // Upload all photos first, then create the review with their keys. If any
    // upload fails we throw before create — no partial review, and the text +
    // already-picked files stay in state so the user can retry.
    mutationFn: async () => {
      let photoStorageKeys: string[] | undefined
      if (files.length > 0) {
        const keys: string[] = []
        for (const f of files) keys.push(await uploadReviewPhoto(f))
        photoStorageKeys = keys
      }
      return reviewsApi.create(bookingId, { rating, text: text.trim() || undefined, photoStorageKeys })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bookings'] })
      hapticSuccess()
      track('review_submitted', { bookingId, rating, photoCount: files.length })
      toast.success('Отзыв отправлен')
      onSuccess(rating)
    },
    onError: (err) => {
      const isUpload = err instanceof Error && err.message.startsWith('Upload')
      toast.error(isUpload ? 'Не удалось загрузить фото — попробуйте ещё раз' : 'Не удалось отправить отзыв')
    },
  })

  const canAddPhotos = files.length < MAX_REVIEW_PHOTOS

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-medium mb-2">Оценка</p>
        <StarRating value={rating} onChange={setRating} size="lg" />
      </div>
      <div>
        <textarea
          className="w-full rounded-xl border bg-surface-base px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/20"
          rows={3}
          placeholder="Расскажите о визите"
          aria-label="Текст отзыва"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </div>

      {/* Photos */}
      <div>
        <p className="text-sm font-medium mb-2">Фото работы (необязательно)</p>
        <div className="flex flex-wrap gap-2">
          {previews.map((url, i) => (
            <div key={url} className="relative h-16 w-16 overflow-hidden rounded-lg bg-surface-tinted">
              <Image src={url} alt={`Фото ${i + 1}`} fill sizes="64px" className="object-cover" unoptimized />
              <button
                type="button"
                aria-label={`Убрать фото ${i + 1}`}
                onClick={() => setFiles((prev) => prev.filter((_, idx) => idx !== i))}
                className="absolute right-0.5 top-0.5 flex size-5 items-center justify-center rounded-full bg-black/60 text-white"
              >
                <X size={11} />
              </button>
            </div>
          ))}
          {canAddPhotos && (
            <button
              type="button"
              aria-label="Добавить фото"
              onClick={() => fileInputRef.current?.click()}
              className="flex h-16 w-16 items-center justify-center rounded-lg border border-dashed border-border-rest text-muted-foreground transition-colors hover:bg-surface-tinted"
            >
              <ImagePlus size={18} />
            </button>
          )}
        </div>
        <input
          ref={fileInputRef}
          type="file"
          aria-label="Загрузить фото к отзыву"
          accept="image/jpeg,image/png,image/webp"
          multiple
          className="hidden"
          onChange={handlePick}
        />
      </div>

      <Button
        className="w-full rounded-xl"
        disabled={rating === 0 || mutation.isPending}
        onClick={() => {
          if (submittingRef.current) return
          submittingRef.current = true
          mutation.mutate(undefined, { onSettled: () => { submittingRef.current = false } })
        }}
      >
        {mutation.isPending ? 'Отправляем...' : 'Отправить отзыв'}
      </Button>
    </div>
  )
}
