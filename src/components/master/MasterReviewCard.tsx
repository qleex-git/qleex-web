'use client'

import { useState } from 'react'
import { StarRating } from '@/components/shared/StarRating'
import { ReviewPhotoStrip } from '@/components/shared/ReviewPhotoStrip'
import { ReviewReplyForm } from './ReviewReplyForm'
import { Pencil, Check, X, Loader2 } from 'lucide-react'
import { reviewsApi } from '@/lib/api'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { formatDateLong } from '@/lib/format'
import type { Review } from '@/types/api'

export function MasterReviewCard({ review }: { review: Review }) {
  const [editing, setEditing] = useState(false)
  const [editText, setEditText] = useState(review.masterReply ?? '')
  const [saving, setSaving] = useState(false)
  const qc = useQueryClient()

  async function handleSaveEdit() {
    if (!editText.trim()) return
    setSaving(true)
    try {
      await reviewsApi.editReply(review.id, { text: editText.trim() })
      // useMyReviews is keyed ['reviews','me',params]; ['reviews','master'] matched
      // nothing, so the edited reply reverted to the stale cached text. Invalidate
      // the broad ['reviews'] key (consistent with useReplyToReview).
      qc.invalidateQueries({ queryKey: ['reviews'] })
      toast.success('Ответ обновлён')
      setEditing(false)
    } catch {
      toast.error('Не удалось обновить ответ')
    } finally {
      setSaving(false)
    }
  }

  function cancelEdit() {
    setEditText(review.masterReply ?? '')
    setEditing(false)
  }

  return (
    <div className="rounded-2xl border border-border-rest bg-card p-4 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <StarRating value={review.rating} size="sm" readonly />
          {review.clientName && (
            <span className="text-sm font-medium truncate text-foreground">{review.clientName}</span>
          )}
        </div>
        <span className="text-xs text-foreground/40 shrink-0">{formatDateLong(review.createdAt)}</span>
      </div>

      {review.text && (
        <p className="text-sm text-foreground/70 leading-relaxed">{review.text}</p>
      )}

      {review.photos && review.photos.length > 0 && (
        <ReviewPhotoStrip photos={review.photos} />
      )}

      {review.masterReply ? (
        <div className="ml-4 mt-2 rounded-xl bg-surface-tinted px-3 py-2 border-l-2 border-primary/30">
          <div className="flex items-center justify-between mb-1">
            <div className="flex items-center gap-2">
              <p className="text-xs font-medium text-primary">Ваш ответ</p>
              {review.masterReplyEditedAt && (
                <span className="text-[10px] text-foreground/30">изменено</span>
              )}
            </div>
            {!editing && (
              <button
                onClick={() => { setEditText(review.masterReply ?? ''); setEditing(true) }}
                className="flex size-11 items-center justify-center rounded-md text-foreground/30 hover:text-primary hover:bg-primary/10 transition-colors"
                title="Редактировать"
                aria-label="Редактировать ответ"
              >
                <Pencil size={12} />
              </button>
            )}
          </div>

          {editing ? (
            <div className="space-y-2">
              <textarea
                value={editText}
                aria-label="Редактировать ответ"
                onChange={e => setEditText(e.target.value)}
                maxLength={500}
                rows={3}
                className="w-full resize-none rounded-lg border border-border-rest bg-card px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/20"
                autoFocus // eslint-disable-line jsx-a11y/no-autofocus
              />
              <div className="flex gap-2">
                <button onClick={handleSaveEdit} disabled={saving || !editText.trim()}
                  className="flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-[12px] font-medium text-white disabled:opacity-50">
                  {saving ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
                  Сохранить
                </button>
                <button onClick={cancelEdit} className="flex items-center gap-1 rounded-lg border border-border-rest px-3 py-1.5 text-[12px] text-foreground/60">
                  <X size={12} /> Отмена
                </button>
              </div>
            </div>
          ) : (
            <>
              <p className="text-sm text-foreground/70 leading-relaxed">{review.masterReply}</p>
              {review.masterReplyAt && (
                <p className="text-[10px] text-foreground/30 mt-1">{formatDateLong(review.masterReplyAt)}</p>
              )}
            </>
          )}
        </div>
      ) : (
        <ReviewReplyForm reviewId={review.id} />
      )}
    </div>
  )
}
