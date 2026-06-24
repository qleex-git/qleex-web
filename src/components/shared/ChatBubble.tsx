'use client'

import { useState, useEffect } from 'react'
import { cn } from '@/lib/utils'
import { Check, CheckCheck, Loader2 } from 'lucide-react'

interface BubbleAction {
  label: string
  onClick: () => void
  loading?: boolean
  primary?: boolean
}

interface ChatBubbleProps {
  message: string
  isMe: boolean
  senderName?: string | null
  time: string
  status?: 'sent' | 'pending' | 'failed'
  onRetry?: () => void
  /** 'system' renders a centered info card (booking lifecycle / request) instead of a bubble. */
  variant?: 'message' | 'system'
  /** Inline actions for a system card (e.g. Подтвердить / Карточка клиента). */
  actions?: BubbleAction[]
  /** Own delivered message that the peer has read → ✓✓ instead of ✓. */
  read?: boolean
  /** Photo attachment URL (messageType IMAGE) — renders a thumbnail + tap-to-zoom lightbox. */
  imageUrl?: string | null
}

export function ChatBubble({ message, isMe, senderName, time, status = 'sent', onRetry, variant = 'message', actions, read, imageUrl }: ChatBubbleProps) {
  const [zoom, setZoom] = useState(false)
  // Defence-in-depth: only ever render an image from an http(s) URL — never a javascript:/data:/
  // other-scheme `src` smuggled through the (backend-trusted) message payload.
  const safeImageUrl = imageUrl && /^https?:\/\//i.test(imageUrl) ? imageUrl : null

  // Close the lightbox on Escape.
  useEffect(() => {
    if (!zoom) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setZoom(false) }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [zoom])
  if (variant === 'system') {
    return (
      <div className="flex justify-center" data-testid="chat-bubble-system">
        <div className="max-w-[85%] rounded-xl bg-surface-tinted px-3.5 py-2 text-center text-xs text-text-secondary ring-1 ring-border">
          <p className="whitespace-pre-wrap break-words">{message}</p>
          {actions && actions.length > 0 && (
            <div className="mt-2 flex flex-wrap justify-center gap-2">
              {actions.map((a) => (
                <button
                  key={a.label}
                  type="button"
                  onClick={a.onClick}
                  disabled={a.loading}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-60',
                    a.primary
                      ? 'bg-primary text-white hover:bg-primary/90'
                      : 'border border-border text-text-secondary hover:bg-surface',
                  )}
                  data-testid={`system-action-${a.primary ? 'primary' : 'secondary'}`}
                >
                  {a.loading && <Loader2 className="size-3 animate-spin" />}
                  {a.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    )
  }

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
        {safeImageUrl && (
          <>
            <button type="button" onClick={() => setZoom(true)} className="mb-1 block" aria-label="Открыть фото">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={safeImageUrl}
                alt="Фото"
                className="max-h-60 w-auto cursor-zoom-in rounded-lg object-cover"
                data-testid="bubble-image"
              />
            </button>
            {zoom && (
              <button
                type="button"
                className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-4"
                onClick={() => setZoom(false)}
                aria-label="Закрыть фото"
                data-testid="image-lightbox"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={safeImageUrl} alt="Фото" className="max-h-full max-w-full rounded-lg object-contain" />
              </button>
            )}
          </>
        )}
        {message && <p className="whitespace-pre-wrap break-words">{message}</p>}
        <div className="flex items-center justify-end gap-1.5 mt-0.5">
          <span className="text-[10px] opacity-60">{time}</span>
          {status === 'pending' && (
            <Loader2 className="size-3 animate-spin" data-testid="bubble-pending" />
          )}
          {/* Delivery ticks on own delivered messages: ✓ delivered, ✓✓ read. */}
          {isMe && status === 'sent' && (
            read
              ? <CheckCheck className="size-3.5 opacity-80" data-testid="bubble-read" />
              : <Check className="size-3.5 opacity-60" data-testid="bubble-delivered" />
          )}
        </div>
        {status === 'failed' && onRetry && (
          <button
            type="button"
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
