'use client'

import { useState, useRef, useEffect, useCallback, useReducer, useMemo } from 'react'
import dynamic from 'next/dynamic'
import { useRouter } from 'next/navigation'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import { useTypingStore, publishTyping } from '@/lib/chat-realtime'
import { applyChatTemplate, formatDateShort } from '@/lib/format'
import { ChatBubble } from '@/components/shared/ChatBubble'
import { ChatBookingActions } from '@/components/shared/ChatBookingActions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useQueryClient, useQuery } from '@tanstack/react-query'
import { chatApi, bookingsApi } from '@/lib/api'
import { useChat } from '@/hooks/useChat'
import { useQuickReplies } from '@/hooks/useQuickReplies'
import { QuickReplyManager } from '@/components/shared/QuickReplyManager'
import { useAuthStore } from '@/stores/auth'
import { Send, Loader2, Paperclip, Settings2 } from 'lucide-react'
import { track } from '@/lib/analytics'
import { toast } from 'sonner'
import { uploadChatImage, validateImageFile } from '@/lib/upload-api'
import { cn } from '@/lib/utils'

const ReviewForm = dynamic(
  () => import('@/components/shared/ReviewForm').then((m) => ({ default: m.ReviewForm })),
  { ssr: false },
)

interface ChatSheetProps {
  /** The booking whose thread this is. Null while no conversation is selected. */
  bookingId: string | null
  /** Sheet title — the peer's name (master name for a client, client name for a master). */
  title: string
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Writable hints used until threadInfo loads (from a booking card / inbox row). */
  fallbackWritable?: boolean
  fallbackWritableUntil?: string | null
  /** Current booking status — gates the master-only "confirm from chat" action. */
  bookingStatus?: string
  /** Master-only: confirm the booking straight from the request card. */
  onConfirmBooking?: () => Promise<void> | void
  /** Master-only: open the client card from the request card. */
  onOpenClientCard?: () => void
  /** Pinned booking-context line under the title (e.g. "Маникюр · 1 июня, 10:00 · Подтверждена"). */
  contextSubtitle?: string
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
}

/** Day-separator label: "Сегодня" / "Вчера" / "1 июня". */
function dayLabel(iso: string): string {
  const d = new Date(iso)
  const dd = new Date(d); dd.setHours(0, 0, 0, 0)
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1)
  if (dd.getTime() === today.getTime()) return 'Сегодня'
  if (dd.getTime() === yesterday.getTime()) return 'Вчера'
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })
}

function sameDay(a: string, b: string): boolean {
  return new Date(a).toDateString() === new Date(b).toDateString()
}

function formatChatDeadline(iso: string) {
  const d = new Date(iso)
  const now = new Date()
  const diffMs = d.getTime() - now.getTime()
  if (diffMs <= 0) return null
  const hours = Math.floor(diffMs / (1000 * 60 * 60))
  const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60))
  if (hours > 0) return `${hours}ч ${minutes}мин`
  return `${minutes}мин`
}

export function ChatSheet({ bookingId: bookingIdProp, title, open, onOpenChange, fallbackWritable, fallbackWritableUntil, bookingStatus, onConfirmBooking, onOpenClientCard, contextSubtitle }: ChatSheetProps) {
  const bookingId = bookingIdProp ?? ''
  const { messages, threadInfo, pendingMessages, send, sendImage, markRead, retry, isLoading } = useChat(bookingId, open && !!bookingId)
  const [text, setText] = useState('')
  const [uploading, setUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const isMaster = useAuthStore((s) => s.user?.role === 'MASTER')
  const { data: quickReplies } = useQuickReplies(open && isMaster)
  const [qrManagerOpen, setQrManagerOpen] = useState(false)
  const qc = useQueryClient()
  // Full booking — drives quick-reply placeholder substitution (C1) and the actions row (B).
  const { data: booking } = useQuery({
    queryKey: ['bookings', 'byId', bookingId],
    queryFn: () => bookingsApi.getById(bookingId).then((r) => r.data.data),
    enabled: open && !!bookingId,
    staleTime: 30_000,
  })
  const templateVars = useMemo(() => ({
    'имя': booking?.client?.name ?? '',
    'услуга': booking?.serviceTitle ?? '',
    'дата': booking?.startsAt ? formatDateShort(booking.startsAt) : '',
    'время': booking?.startsAt ? new Date(booking.startsAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : '',
  }), [booking])

  const router = useRouter()
  // C2 — inline actions on the client-facing SYSTEM auto-cards (review / rebook).
  const [reviewOpen, setReviewOpen] = useState(false)
  const handleCardRebook = useCallback(() => {
    onOpenChange(false)
    const mid = booking?.master?.id ?? booking?.masterId
    if (!mid) return
    const sid = booking?.service?.id
    const url = sid ? `/masters/${mid}?serviceId=${sid}&source=rebook` : `/masters/${mid}`
    track('booking_rebook', { bookingId, source: 'chat_card' })
    router.push(url)
  }, [booking, bookingId, onOpenChange, router])

  const handleUnblock = useCallback(async () => {
    if (!bookingId) return
    try {
      await chatApi.unblock(bookingId)
      qc.invalidateQueries({ queryKey: ['chat', bookingId] })
      qc.invalidateQueries({ queryKey: ['chat', 'inbox'] })
    } catch { /* keep the banner; user can retry */ }
  }, [bookingId, qc])
  const [confirming, setConfirming] = useState(false)
  const [justConfirmed, setJustConfirmed] = useState(false)
  const lastTypingSentRef = useRef(0)
  const typingUntil = useTypingStore((s) => (bookingId ? s.typingUntil[bookingId] : undefined))
  const [, forceTick] = useReducer((x: number) => x + 1, 0)
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const trackedOpenRef = useRef(false)
  const atBottomRef = useRef(true)
  const [showJump, setShowJump] = useState(false)

  const scrollToBottom = useCallback(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
    setShowJump(false)
  }, [])

  const handleScroll = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight
    atBottomRef.current = distFromBottom < 60
    if (atBottomRef.current) setShowJump(false)
  }, [])

  // Reset per-conversation state when switching bookings (the sheet is a single persistent
  // instance in the inbox) so draft text / confirm state / typing throttle don't leak across.
  useEffect(() => {
    setText('')
    setConfirming(false)
    setJustConfirmed(false)
    setUploading(false)
    setShowJump(false)
    setReviewOpen(false)
    lastTypingSentRef.current = 0
    atBottomRef.current = true
  }, [bookingId])

  // Auto-scroll only when already at the bottom; otherwise show a "new messages" jump pill
  // (Telegram/WhatsApp behaviour — don't yank the user away from older messages they're reading).
  const lastCountRef = useRef(0)
  useEffect(() => {
    const count = messages.length + pendingMessages.length
    if (atBottomRef.current) {
      const el = scrollRef.current
      if (el) el.scrollTop = el.scrollHeight
    } else if (count > lastCountRef.current) {
      setShowJump(true)
    }
    lastCountRef.current = count
  }, [messages, pendingMessages])

  // Mark as read on open and on new messages
  useEffect(() => {
    if (open && bookingId) {
      const t = setTimeout(() => markRead(), 1000)
      return () => clearTimeout(t)
    }
  }, [open, bookingId, messages.length, markRead])

  // Track open — exactly once per (open, bookingId), not again when threadInfo resolves.
  useEffect(() => {
    if (open && bookingId && !trackedOpenRef.current) {
      trackedOpenRef.current = true
      track('chat_opened', { bookingId, unreadCount: threadInfo?.unreadCount ?? 0 })
    } else if (!open) {
      trackedOpenRef.current = false
    }
  }, [open, bookingId, threadInfo?.unreadCount])

  const handleSend = useCallback(() => {
    const trimmed = text.trim()
    if (!trimmed) return
    atBottomRef.current = true // sending your own message always snaps to the bottom
    send(trimmed)
    setText('')
    inputRef.current?.focus()
    track('chat_message_sent', { bookingId, length: trimmed.length })
  }, [text, send, bookingId])

  // Re-evaluate the peer-typing window every second while the sheet is open.
  useEffect(() => {
    if (!open) return
    const i = setInterval(forceTick, 1000)
    return () => clearInterval(i)
  }, [open])
  const peerTyping = !!typingUntil && typingUntil > Date.now()

  const handleTextChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setText(e.target.value)
    if (!bookingId) return
    const now = Date.now()
    if (now - lastTypingSentRef.current > 3000) {
      lastTypingSentRef.current = now
      publishTyping(bookingId)
    }
  }, [bookingId])

  const handleConfirm = useCallback(async () => {
    if (!onConfirmBooking) return
    setConfirming(true)
    try {
      await onConfirmBooking()
      setJustConfirmed(true)
    } finally {
      setConfirming(false)
    }
  }, [onConfirmBooking])

  const showConfirm = !!onConfirmBooking && !justConfirmed && (bookingStatus == null || bookingStatus === 'PENDING')

  const handlePickImage = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = '' // allow re-picking the same file
    if (!file) return
    const err = validateImageFile(file)
    if (err) { toast.error(err); return }
    setUploading(true)
    try {
      const att = await uploadChatImage(file)
      atBottomRef.current = true // snap to bottom for your own photo
      sendImage({
        attachmentObjectKey: att.key,
        attachmentContentType: att.contentType,
        attachmentWidth: att.width,
        attachmentHeight: att.height,
      })
      track('chat_image_sent', { bookingId })
    } catch {
      toast.error('Не удалось отправить фото')
    } finally {
      setUploading(false)
    }
  }, [sendImage, bookingId])

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault()
        handleSend()
      }
    },
    [handleSend],
  )

  const blocked = threadInfo?.blocked ?? false
  const chatWritable = !blocked && (threadInfo?.chatWritable ?? (fallbackWritable ?? false))
  const chatWritableUntil = threadInfo?.chatWritableUntil ?? fallbackWritableUntil
  const chatClosed = threadInfo?.chatClosed ?? false
  const peerLastReadAt = threadInfo?.peerLastReadAt ?? null

  const deadlineLabel = chatWritableUntil ? formatChatDeadline(chatWritableUntil) : null

  const inputPlaceholder = blocked
    ? 'Чат заблокирован'
    : chatClosed
      ? 'Чат закрыт'
      : !chatWritable
        ? 'Чат будет доступен после подтверждения'
        : 'Сообщение...'

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title={title || 'Чат'}
      context="chat"
    >
      <div className="flex flex-col h-[70svh] max-h-[600px]">
        {/* Pinned booking-context header — disambiguates two bookings with the same peer */}
        {contextSubtitle && (
          <div className="mb-2 truncate rounded-lg bg-surface-tinted px-3 py-1.5 text-center text-xs text-text-secondary" data-testid="chat-context-header">
            {contextSubtitle}
          </div>
        )}

        {/* Inline booking actions (B) — same flows as the booking-detail card, no fork */}
        {booking && (
          <ChatBookingActions
            booking={booking}
            viewerRole={isMaster ? 'MASTER' : 'CLIENT'}
            onNavigateAway={() => onOpenChange(false)}
            onOpenClientCard={onOpenClientCard}
            onOpenReview={() => setReviewOpen(true)}
          />
        )}

        {/* Deadline banner */}
        {chatWritable && deadlineLabel && (
          <div className="text-xs text-center text-text-muted bg-surface-tinted py-1.5 px-3 rounded-lg mb-2" data-testid="chat-deadline-banner">
            Чат доступен ещё {deadlineLabel}
          </div>
        )}

        {/* Messages area */}
        <div className="relative flex-1 overflow-hidden">
          <div ref={scrollRef} onScroll={handleScroll} className="h-full overflow-y-auto space-y-2 px-1 py-2" data-testid="chat-messages">
            {isLoading && messages.length === 0 && (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="size-6 animate-spin text-text-muted" />
              </div>
            )}
            {!isLoading && messages.length === 0 && pendingMessages.length === 0 && (
              <p className="text-center text-sm text-text-muted py-8" data-testid="chat-empty">
                Нет сообщений
              </p>
            )}
            {messages.map((msg, i) => {
              const prev = messages[i - 1]
              const showDay = !prev || !sameDay(prev.createdAt, msg.createdAt)
              const separator = showDay ? (
                <div key={`day-${msg.id}`} className="my-2 flex justify-center">
                  <span className="rounded-full bg-surface-tinted px-2.5 py-0.5 text-[11px] text-text-muted">{dayLabel(msg.createdAt)}</span>
                </div>
              ) : null

              if (msg.messageType === 'SYSTEM') {
                const isRequestCard = msg.visibility === 'MASTER_ONLY'
                // C2: client-facing auto-cards carry a structured action discriminator.
                let actions: Array<{ label: string; onClick: () => void; loading?: boolean; primary?: boolean }> | undefined =
                  isRequestCard
                    ? [
                        ...(showConfirm ? [{ label: 'Подтвердить', onClick: handleConfirm, loading: confirming, primary: true }] : []),
                        ...(onOpenClientCard ? [{ label: 'Карточка клиента', onClick: onOpenClientCard }] : []),
                      ]
                    : undefined
                if (msg.systemAction === 'REVIEW_REQUEST') {
                  // Hide the action once the review is already left (canReview === false);
                  // keep it while the booking is still loading (undefined) to avoid a flicker.
                  actions = booking?.canReview !== false
                    ? [{ label: 'Оставить отзыв', onClick: () => setReviewOpen(true), primary: true }]
                    : undefined
                } else if (msg.systemAction === 'REBOOK') {
                  actions = [{ label: 'Записаться снова', onClick: handleCardRebook, primary: true }]
                }
                return (
                  <div key={msg.id}>
                    {separator}
                    <ChatBubble message={msg.message} isMe={false} time={formatTime(msg.createdAt)} variant="system" actions={actions} />
                  </div>
                )
              }
              // Group consecutive same-sender messages: only the first shows the sender name.
              const grouped = !showDay && prev && prev.messageType !== 'SYSTEM' && prev.senderId === msg.senderId
              const read = msg.isMe && !!peerLastReadAt && new Date(msg.createdAt).getTime() <= new Date(peerLastReadAt).getTime()
              return (
                <div key={msg.id}>
                  {separator}
                  <ChatBubble
                    message={msg.message}
                    isMe={msg.isMe}
                    senderName={msg.isMe || grouped ? null : msg.senderName}
                    time={formatTime(msg.createdAt)}
                    read={read}
                    imageUrl={msg.messageType === 'IMAGE' ? msg.attachmentUrl : null}
                  />
                </div>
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

          {/* "New messages" jump pill — appears when messages arrive while scrolled up */}
          {showJump && (
            <button
              type="button"
              onClick={scrollToBottom}
              className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-white shadow-md"
              data-testid="chat-jump-pill"
            >
              Новые сообщения ↓
            </button>
          )}
        </div>

        {/* Master quick-reply chips — tap to insert into the input; gear opens the manager */}
        {isMaster && chatWritable && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-2 pt-1" data-testid="chat-quick-replies">
            <button
              type="button"
              onClick={() => setQrManagerOpen(true)}
              className="shrink-0 rounded-full border border-border bg-surface p-1.5 text-text-muted hover:bg-surface-tinted"
              aria-label="Управление шаблонами"
              data-testid="quick-reply-manage-btn"
            >
              <Settings2 className="size-3.5" />
            </button>
            {(quickReplies ?? []).map((qr) => (
              <button
                key={qr.id}
                type="button"
                onClick={() => { setText(applyChatTemplate(qr.text, templateVars)); inputRef.current?.focus() }}
                className="shrink-0 rounded-full border border-border bg-surface px-3 py-1 text-xs text-text-secondary hover:bg-surface-tinted"
                data-testid="quick-reply-chip"
              >
                {applyChatTemplate(qr.text, templateVars)}
              </button>
            ))}
          </div>
        )}
        {isMaster && <QuickReplyManager open={qrManagerOpen} onOpenChange={setQrManagerOpen} />}

        {/* C2 — review form opened from the post-visit auto-card */}
        {reviewOpen && bookingId && (
          <ResponsiveSheet open={reviewOpen} onOpenChange={setReviewOpen} title="Отзыв о визите" context="review-detail">
            <div className="py-4">
              <ReviewForm
                bookingId={bookingId}
                onSuccess={() => {
                  setReviewOpen(false)
                  qc.invalidateQueries({ queryKey: ['chat', bookingId] })
                  qc.invalidateQueries({ queryKey: ['bookings', 'byId', bookingId] })
                  toast.success('Спасибо за отзыв!')
                }}
              />
            </div>
          </ResponsiveSheet>
        )}

        {/* Typing indicator */}
        {peerTyping && (
          <p className="px-1 pb-1 text-xs italic text-text-muted" data-testid="chat-typing">печатает…</p>
        )}

        {/* Blocked banner — replaces the composer affordances with an unblock CTA */}
        {blocked && (
          <div className="flex items-center justify-between gap-2 border-t pt-2" data-testid="chat-blocked-banner">
            <span className="text-xs text-text-muted">Вы заблокировали этот чат</span>
            <Button size="sm" variant="outline" className="rounded-lg" onClick={handleUnblock}>Разблокировать</Button>
          </div>
        )}

        {/* Input area */}
        <div className={cn('flex items-center gap-2 pt-2 border-t', blocked && 'hidden')} data-testid="chat-input-area">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={handlePickImage}
            aria-label="Загрузить фото"
            data-testid="chat-file-input"
          />
          <Button
            size="icon"
            variant="ghost"
            className="shrink-0 rounded-xl"
            onClick={() => fileInputRef.current?.click()}
            disabled={!chatWritable || uploading}
            data-testid="chat-attach-btn"
            aria-label="Прикрепить фото"
          >
            {uploading ? <Loader2 className="size-4 animate-spin" /> : <Paperclip className="size-4" />}
          </Button>
          <Input
            ref={inputRef}
            value={text}
            onChange={handleTextChange}
            onKeyDown={handleKeyDown}
            placeholder={inputPlaceholder}
            disabled={!chatWritable}
            maxLength={1000}
            className="flex-1 rounded-xl"
            data-testid="chat-input"
          />
          <Button
            size="icon"
            className="shrink-0 rounded-xl"
            onClick={handleSend}
            disabled={!chatWritable || !text.trim()}
            data-testid="chat-send-btn"
          >
            <Send className="size-4" />
          </Button>
        </div>
      </div>
    </ResponsiveSheet>
  )
}
