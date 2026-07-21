'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { useReplyToReview } from '@/hooks/useReviews'
import { Loader2 } from 'lucide-react'

interface ReviewReplyFormProps {
  reviewId: string
}

export function ReviewReplyForm({ reviewId }: ReviewReplyFormProps) {
  const [text, setText] = useState('')
  const { mutate, isPending } = useReplyToReview()

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!text.trim() || isPending) return
    // Clear the draft on success so the textarea doesn't keep showing the sent reply.
    mutate({ reviewId, text: text.trim() }, { onSuccess: () => setText('') })
  }

  return (
    <form onSubmit={handleSubmit} className="mt-3 space-y-2">
      <p className="text-xs text-text-muted">
        Ответ будет опубликован под отзывом и виден клиентам
      </p>
      <Textarea
        value={text}
        onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setText(e.target.value)}
        placeholder="Ваш ответ на отзыв..."
        aria-label="Текст ответа"
        maxLength={500}
        disabled={isPending}
        rows={3}
      />
      <div className="flex items-center justify-between">
        <span className="text-xs text-text-muted">{text.length}/500</span>
        <Button type="submit" size="sm" disabled={!text.trim() || isPending}>
          {isPending && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
          Ответить
        </Button>
      </div>
    </form>
  )
}
