'use client'

import { useState } from 'react'
import { Star } from 'lucide-react'
import { ticketsApi } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'

/** CSAT prompt shown to a ticket author once the ticket is resolved/closed. */
export function TicketRatingPrompt({ ticketId }: { ticketId: string }) {
  const [score, setScore] = useState(0)
  const [comment, setComment] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [busy, setBusy] = useState(false)

  if (submitted) {
    return (
      <div className="rounded-2xl border bg-surface-base p-4 text-sm text-text-muted">
        Спасибо за оценку!
      </div>
    )
  }

  const submit = async () => {
    if (score < 1) return
    setBusy(true)
    try {
      await ticketsApi.rate(ticketId, score, comment.trim() || undefined)
      setSubmitted(true)
      toast.success('Спасибо за оценку!')
    } catch {
      toast.error('Не удалось отправить оценку')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="rounded-2xl border bg-surface-base p-4 space-y-3">
      <p className="text-sm font-medium">Оцените работу поддержки</p>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            aria-label={`Оценка ${n}`}
            onClick={() => setScore(n)}
            className="p-0.5"
          >
            <Star size={28} className={score >= n ? 'fill-amber-400 text-amber-400' : 'text-text-muted'} />
          </button>
        ))}
      </div>
      <textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        aria-label="Комментарий к оценке"
        placeholder="Комментарий (необязательно)"
        maxLength={1000}
        rows={2}
        className="w-full rounded-lg border bg-surface-base px-3 py-2 text-sm"
      />
      <Button onClick={submit} disabled={score < 1 || busy} className="rounded-xl">
        Отправить оценку
      </Button>
    </div>
  )
}
