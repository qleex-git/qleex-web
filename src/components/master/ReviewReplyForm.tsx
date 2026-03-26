'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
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
    mutate({ reviewId, text: text.trim() })
  }

  return (
    <form onSubmit={handleSubmit} className="mt-3 space-y-2">
      <p className="text-xs text-muted-foreground">
        Ответ будет опубликован под отзывом и виден клиентам
      </p>
      <textarea
        value={text}
        onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setText(e.target.value)}
        placeholder="Ваш ответ на отзыв..."
        aria-label="Текст ответа"
        maxLength={500}
        disabled={isPending}
        rows={3}
        className="w-full resize-none rounded-xl border border-border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50"
      />
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">{text.length}/500</span>
        <Button type="submit" size="sm" disabled={!text.trim() || isPending}>
          {isPending && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
          Ответить
        </Button>
      </div>
    </form>
  )
}
