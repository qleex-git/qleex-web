'use client'

import { useState, useRef, useEffect, useCallback, useMemo } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import { ChatBubble } from '@/components/shared/ChatBubble'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useChat, CHAT_KEY } from '@/hooks/useChat'
import type { ChatMessagesResponse } from '@/types/api'
import { chatApi } from '@/lib/api'
import { Send, Loader2, Paperclip } from 'lucide-react'
import { toast } from 'sonner'
import { uploadChatImage, validateImageFile } from '@/lib/upload-api'
import { cn } from '@/lib/utils'

/**
 * Direct master⇄client chat that is NOT tied to a booking (pair-chat). Deliberately a separate,
 * lean sheet from the booking-coupled ChatSheet — it shares the data layer (useChat + chatApi +
 * ChatBubble) but carries none of the booking machinery (confirm / review / deadline / quick-reply
 * vars). Two modes:
 *  - initiate: `clientId` set, no thread yet. The first send calls openClientChat, which opens the
 *    relationship thread and returns its id; the sheet then switches to thread-addressing.
 *  - thread: `threadId` set (an existing relationship thread, e.g. from a bookingless inbox row).
 *
 * Behind the build-time NEXT_PUBLIC_PAIR_CHAT_ENABLED flag at every call site; the backend
 * app.chat.pair-chat.enabled is the real kill-switch and 404-equivalents every path when off.
 */
interface PairChatSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Peer (client) name for the title. */
  title: string
  /** Initiate mode: the client to open a direct chat with. Exactly one of clientId/threadId is set. */
  clientId?: string | null
  /** Thread mode: an already-open relationship thread. */
  threadId?: string | null
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
}

export function PairChatSheet({ open, onOpenChange, title, clientId, threadId: threadIdProp }: PairChatSheetProps) {
  const qc = useQueryClient()
  // Once initiate resolves a thread, switch to addressing it by threadId for the rest of the session.
  const [resolvedThreadId, setResolvedThreadId] = useState<string | null>(null)
  const threadId = threadIdProp ?? resolvedThreadId

  // Stable address reference so useChat's query key / invalidation target don't churn each render.
  const chatAddress = useMemo(() => ({ kind: 'thread' as const, threadId: threadId ?? '' }), [threadId])
  const { messages, threadInfo, pendingMessages, send, sendImage, markRead, retry, isLoading } =
    useChat(chatAddress, open && !!threadId)

  const [text, setText] = useState('')
  const [initiating, setInitiating] = useState(false)
  // Synchronous in-flight guard — state updates are async, so a rapid Enter+click (or double-Enter)
  // could fire two openClientChat calls and open two threads before `initiating` commits.
  const initiatingRef = useRef(false)
  const [uploading, setUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  // Reset per-conversation state when the target changes or the sheet closes.
  useEffect(() => {
    setText('')
    setUploading(false)
    setInitiating(false)
    initiatingRef.current = false // closing abandons any in-flight initiate; don't freeze the next open
    if (!open) setResolvedThreadId(null)
  }, [open, clientId, threadIdProp])

  // Auto-scroll to bottom on new content.
  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages, pendingMessages])

  // Mark read on open + on new messages (thread mode only).
  useEffect(() => {
    if (open && threadId) {
      const t = setTimeout(() => markRead(), 1000)
      return () => clearTimeout(t)
    }
  }, [open, threadId, messages.length, markRead])

  const blocked = threadInfo?.blocked ?? false
  const composerDisabled = blocked
  const inputPlaceholder = blocked ? 'Сообщения недоступны' : 'Сообщение...'

  const handleUnblock = useCallback(async () => {
    if (!threadId) return
    try {
      await chatApi.unblock(threadId) // backend resolves a thread-id the same as a booking-id
      qc.invalidateQueries({ queryKey: ['chat', threadId] }) // id-prefix → matches the thread's query
      qc.invalidateQueries({ queryKey: ['chat', 'inbox'] })
    } catch {
      toast.error('Не удалось разблокировать') // keep the banner; the user can retry
    }
  }, [threadId, qc])

  const handleSend = useCallback(async () => {
    const trimmed = text.trim()
    if (!trimmed || composerDisabled) return

    if (!threadId) {
      // Initiate: open the relationship thread with the first message, then switch to thread mode.
      if (!clientId || initiatingRef.current) return
      initiatingRef.current = true
      setInitiating(true)
      try {
        const res = await chatApi.openClientChat(clientId, { message: trimmed, clientMessageId: crypto.randomUUID() })
        const result = res.data.data
        if (result?.threadId) {
          // Seed the new thread's cache with the just-sent message so it shows immediately,
          // instead of an empty chat until the first 5s poll lands. The poll then reconciles
          // (same message id → dedup) and fills in any reply.
          qc.setQueryData(CHAT_KEY({ kind: 'thread', threadId: result.threadId }), {
            messages: [result.message],
            threadInfo: {
              threadId: result.threadId, bookingId: null, chatAvailable: true, chatWritable: true,
              chatWritableUntil: null, chatClosed: false, unreadCount: 0,
            },
          } satisfies ChatMessagesResponse)
          setResolvedThreadId(result.threadId)
          setText('')
          qc.invalidateQueries({ queryKey: ['chat', 'inbox'] })
        }
      } catch {
        toast.error('Не удалось отправить сообщение')
      } finally {
        initiatingRef.current = false
        setInitiating(false)
      }
      return
    }

    send(trimmed)
    setText('')
    inputRef.current?.focus()
  }, [text, composerDisabled, threadId, clientId, send, qc])

  const handlePickImage = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !threadId) return
    const err = validateImageFile(file)
    if (err) { toast.error(err); return }
    setUploading(true)
    try {
      const att = await uploadChatImage(file)
      sendImage({
        attachmentObjectKey: att.key,
        attachmentContentType: att.contentType,
        attachmentWidth: att.width,
        attachmentHeight: att.height,
      })
    } catch {
      toast.error('Не удалось отправить фото')
    } finally {
      setUploading(false)
    }
  }, [sendImage, threadId])

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      void handleSend()
    }
  }, [handleSend])

  const peerLastReadAt = threadInfo?.peerLastReadAt ?? null

  return (
    <ResponsiveSheet open={open} onOpenChange={onOpenChange} title={title || 'Чат'} context="chat">
      <div className="flex flex-col h-[70svh] max-h-[600px]">
        <div className="relative flex-1 overflow-hidden">
          <div ref={scrollRef} className="h-full overflow-y-auto space-y-2 px-1 py-2" data-testid="pair-chat-messages">
            {isLoading && messages.length === 0 && threadId && (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="size-6 animate-spin text-text-muted" />
              </div>
            )}
            {messages.length === 0 && pendingMessages.length === 0 && (!isLoading || !threadId) && (
              <p className="text-center text-sm text-text-muted py-8" data-testid="pair-chat-empty">
                {threadId ? 'Нет сообщений' : 'Напишите первое сообщение клиенту'}
              </p>
            )}
            {messages.map((msg, i) => {
              const prev = messages[i - 1]
              const grouped = prev && prev.messageType !== 'SYSTEM' && prev.senderId === msg.senderId
              const read = msg.isMe && !!peerLastReadAt && new Date(msg.createdAt).getTime() <= new Date(peerLastReadAt).getTime()
              return (
                <ChatBubble
                  key={msg.id}
                  message={msg.message}
                  isMe={msg.isMe}
                  senderName={msg.isMe || grouped ? null : msg.senderName}
                  time={formatTime(msg.createdAt)}
                  read={read}
                  imageUrl={msg.messageType === 'IMAGE' ? msg.attachmentUrl : null}
                />
              )
            })}
            {pendingMessages.map((pm) => (
              <ChatBubble
                key={pm.tempId}
                message={pm.message}
                isMe
                time=""
                status={pm.status}
                onRetry={pm.status === 'failed' ? () => retry(pm.tempId) : undefined}
              />
            ))}
          </div>
        </div>

        {blocked && (
          <div className="flex items-center justify-between gap-2 border-t pt-2" data-testid="pair-chat-blocked-banner">
            <span className="text-xs text-text-muted">Чат заблокирован</span>
            <Button size="sm" variant="outline" className="rounded-lg" onClick={handleUnblock}>Разблокировать</Button>
          </div>
        )}

        <div className={cn('flex items-center gap-2 pt-2 border-t', blocked && 'hidden')} data-testid="pair-chat-input-area">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={handlePickImage}
            aria-label="Загрузить фото"
            data-testid="pair-chat-file-input"
          />
          <Button
            size="icon"
            variant="ghost"
            className="shrink-0 rounded-xl"
            onClick={() => fileInputRef.current?.click()}
            /* Attachments only after the thread exists — initiate is text-only. */
            disabled={composerDisabled || uploading || !threadId}
            data-testid="pair-chat-attach-btn"
            aria-label="Прикрепить фото"
          >
            {uploading ? <Loader2 className="size-4 animate-spin" /> : <Paperclip className="size-4" />}
          </Button>
          <Input
            ref={inputRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={inputPlaceholder}
            disabled={composerDisabled || initiating}
            maxLength={1000}
            className="flex-1 rounded-xl"
            data-testid="pair-chat-input"
          />
          <Button
            size="icon"
            className="shrink-0 rounded-xl"
            onClick={() => void handleSend()}
            disabled={composerDisabled || initiating || !text.trim()}
            data-testid="pair-chat-send-btn"
          >
            {initiating ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
          </Button>
        </div>
      </div>
    </ResponsiveSheet>
  )
}
