'use client'

import { cn } from '@/lib/utils'
import { Loader2 } from 'lucide-react'

interface ChatBubbleProps {
  message: string
  isMe: boolean
  senderName?: string | null
  time: string
  status?: 'sent' | 'pending' | 'failed'
  onRetry?: () => void
}

export function ChatBubble({ message, isMe, senderName, time, status = 'sent', onRetry }: ChatBubbleProps) {
  return (
    <div className={cn('flex', isMe ? 'justify-end' : 'justify-start')} data-testid="chat-bubble">
      <div
        className={cn(
          'max-w-[75%] rounded-2xl px-3.5 py-2 text-sm',
          isMe
            ? 'bg-primary text-primary-foreground rounded-br-md'
            : 'bg-surface-tinted rounded-bl-md',
          status === 'pending' && 'opacity-60',
          status === 'failed' && 'border border-state-error',
        )}
        data-testid={isMe ? 'bubble-own' : 'bubble-other'}
      >
        {!isMe && senderName && (
          <p className="text-xs font-medium mb-0.5 opacity-70">{senderName}</p>
        )}
        <p className="whitespace-pre-wrap break-words">{message}</p>
        <div className="flex items-center justify-end gap-1.5 mt-0.5">
          <span className="text-[10px] opacity-60">{time}</span>
          {status === 'pending' && (
            <Loader2 className="size-3 animate-spin" data-testid="bubble-pending" />
          )}
        </div>
        {status === 'failed' && onRetry && (
          <button
            className="text-xs text-state-error underline mt-1"
            onClick={onRetry}
            data-testid="bubble-retry"
          >
            Повторить
          </button>
        )}
      </div>
    </div>
  )
}
