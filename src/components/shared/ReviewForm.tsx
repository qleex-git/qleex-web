'use client'

import { useState, useEffect, useRef } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import Image from 'next/image'
import { ImagePlus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { FormError } from '@/components/ui/form-error'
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
  // Each photo keeps its own object-URL for the lifetime of that File, so adding/removing one never
  // recreates (and momentarily revokes) the URLs of the others — which flashed broken thumbnails.
  const [items, setItems] = useState<{ file: File; url: string }[]>([])
  const qc = useQueryClient()
  const reviewTrackedRef = useRef<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  // Re-entrancy guard: `mutation.isPending` flips async, so a fast double-tap can
  // fire two mutate() calls (two uploads + a duplicate-review attempt) before the
  // button disables. Mirrors the booking flow's confirmingRef.
  const submittingRef = useRef(false)

  // The items-diff effect is the SINGLE owner of revocation: when a photo is removed its URL is
  // revoked here (not eagerly in the click handler, which could double-revoke against the unmount path);
  // the unmount cleanup revokes whatever URLs remain. Each URL is therefore revoked exactly once.
  const itemsRef = useRef(items)
  useEffect(() => {
    const live = new Set(items.map((it) => it.url))
    itemsRef.current.forEach((it) => { if (!live.has(it.url)) URL.revokeObjectURL(it.url) })
    itemsRef.current = items
  }, [items])
  useEffect(() => () => { itemsRef.current.forEach((it) => URL.revokeObjectURL(it.url)) }, [])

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
    const slots = MAX_REVIEW_PHOTOS - items.length
    const accepted: File[] = []
    for (const f of picked.slice(0, Math.max(0, slots))) {
      const err = validateImageFile(f)
      if (err) { toast.error(err); continue }
      accepted.push(f)
    }
    if (picked.length > slots) toast.warning(`Можно добавить до ${MAX_REVIEW_PHOTOS} фото`)
    if (accepted.length) setItems((prev) => [...prev, ...accepted.map((f) => ({ file: f, url: URL.createObjectURL(f) }))])
  }

  const mutation = useMutation({
    // Upload all photos first, then create the review with their keys. If any
    // upload fails we throw before create — no partial review, and the text +
    // already-picked files stay in state so the user can retry.
    mutationFn: async () => {
      let photoStorageKeys: string[] | undefined
      if (items.length > 0) {
        const keys: string[] = []
        for (const it of items) keys.push(await uploadReviewPhoto(it.file))
        photoStorageKeys = keys
      }
      return reviewsApi.create(bookingId, { rating, text: text.trim() || undefined, photoStorageKeys })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bookings'] })
      hapticSuccess()
      track('review_submitted', { bookingId, rating, photoCount: items.length })
      toast.success('Отзыв отправлен')
      onSuccess(rating)
    },
    onError: (err) => {
      const isUpload = err instanceof Error && err.message.startsWith('Upload')
      toast.error(isUpload ? 'Не удалось загрузить фото — попробуйте ещё раз' : 'Не удалось отправить отзыв')
    },
  })

  const canAddPhotos = items.length < MAX_REVIEW_PHOTOS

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
          {items.map((it, i) => (
            <div key={it.url} className="relative h-16 w-16 overflow-hidden rounded-lg bg-surface-tinted">
              <Image src={it.url} alt={`Фото ${i + 1}`} fill sizes="64px" className="object-cover" unoptimized />
              <button
                type="button"
                aria-label={`Убрать фото ${i + 1}`}
                onClick={() => setItems((prev) => prev.filter((_, idx) => idx !== i))}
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

      {/* Submit is gated on a rating being picked, with nothing said about it —
          a screen-reader user met a dead button. announce={false}: this clears
          the moment a star is chosen, it is not a submit result. */}
      <FormError id="review-form-blocked" announce={false} className="text-xs">
        {rating === 0 && !mutation.isPending ? 'Поставьте оценку, чтобы отправить отзыв' : null}
      </FormError>

      <Button
        className="w-full rounded-xl"
        disabled={rating === 0 || mutation.isPending}
        aria-describedby={rating === 0 ? 'review-form-blocked' : undefined}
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
