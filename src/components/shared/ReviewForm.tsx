'use client'

import { useState, useEffect, useRef } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { StarRating } from '@/components/shared/StarRating'
import { reviewsApi } from '@/lib/api'
import { hapticSuccess } from '@/lib/haptics'
import { track } from '@/lib/analytics'

export function ReviewForm({
  bookingId,
  onSuccess,
}: {
  bookingId: string
  onSuccess: (rating?: number) => void
}) {
  const [rating, setRating] = useState(0)
  const [text, setText] = useState('')
  const qc = useQueryClient()
  const reviewTrackedRef = useRef<string | null>(null)

  useEffect(() => {
    if (bookingId && reviewTrackedRef.current !== bookingId) {
      reviewTrackedRef.current = bookingId
      track('review_started', { bookingId })
    }
  }, [bookingId])

  const mutation = useMutation({
    mutationFn: () =>
      reviewsApi.create(bookingId, { rating, text: text.trim() || undefined }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bookings'] })
      hapticSuccess()
      track('review_submitted', { bookingId, rating })
      toast.success('Отзыв отправлен')
      onSuccess(rating)
    },
    onError: () => toast.error('Не удалось отправить отзыв'),
  })

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-medium mb-2">Оценка</p>
        <StarRating value={rating} onChange={setRating} size="lg" />
      </div>
      <div>
        <textarea
          className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm resize-none focus:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          rows={3}
          placeholder="Расскажите о визите"
          aria-label="Текст отзыва"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </div>
      <Button
        className="w-full rounded-xl"
        disabled={rating === 0 || mutation.isPending}
        onClick={() => mutation.mutate()}
      >
        {mutation.isPending ? 'Отправляем...' : 'Отправить отзыв'}
      </Button>
    </div>
  )
}
