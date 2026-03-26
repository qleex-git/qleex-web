'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import { ChatBubble } from '@/components/shared/ChatBubble'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useChat } from '@/hooks/useChat'
import { Send, Loader2 } from 'lucide-react'
import { track } from '@/lib/analytics'
import type { Booking } from '@/types/api'

interface ChatSheetProps {
  booking: Booking | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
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

export function ChatSheet({ booking, open, onOpenChange }: ChatSheetProps) {
  const bookingId = booking?.id ?? ''
  const { messages, threadInfo, pendingMessages, send, markRead, retry, isLoading } = useChat(bookingId, open && !!bookingId)
  const [text, setText] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, pendingMessages])

  // Mark as read on open and on new messages
  useEffect(() => {
    if (open && bookingId) {
      const t = setTimeout(() => markRead(), 1000)
      return () => clearTimeout(t)
    }
  }, [open, bookingId, messages.length, markRead])

  // Track open
  useEffect(() => {
    if (open && bookingId) {
      track('chat_opened', { bookingId, unreadCount: threadInfo?.unreadCount ?? 0 })
    }
  }, [open, bookingId, threadInfo?.unreadCount])

  const handleSend = useCallback(() => {
    const trimmed = text.trim()
    if (!trimmed) return
    send(trimmed)
    setText('')
    inputRef.current?.focus()
    track('chat_message_sent', { bookingId, length: trimmed.length })
  }, [text, send, bookingId])

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault()
        handleSend()
      }
    },
    [handleSend],
  )

  const chatWritable = threadInfo?.chatWritable ?? (booking?.chatWritable ?? false)
  const chatWritableUntil = threadInfo?.chatWritableUntil ?? booking?.chatWritableUntil
  const chatClosed = threadInfo?.chatClosed ?? false

  const deadlineLabel = chatWritableUntil ? formatChatDeadline(chatWritableUntil) : null

  const inputPlaceholder = chatClosed
    ? 'Чат закрыт'
    : !chatWritable
      ? 'Чат будет доступен после подтверждения'
      : 'Сообщение...'

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title={booking ? booking.masterName : 'Чат'}
      context="chat"
    >
      <div className="flex flex-col h-[70vh] max-h-[600px]">
        {/* Deadline banner */}
        {chatWritable && deadlineLabel && (
          <div className="text-xs text-center text-muted-foreground bg-secondary/50 py-1.5 px-3 rounded-lg mb-2" data-testid="chat-deadline-banner">
            Чат доступен ещё {deadlineLabel}
          </div>
        )}

        {/* Messages area */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto space-y-2 px-1 py-2" data-testid="chat-messages">
          {isLoading && messages.length === 0 && (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="size-6 animate-spin text-muted-foreground" />
            </div>
          )}
          {!isLoading && messages.length === 0 && pendingMessages.length === 0 && (
            <p className="text-center text-sm text-muted-foreground py-8" data-testid="chat-empty">
              Нет сообщений
            </p>
          )}
          {messages.map((msg) => (
            <ChatBubble
              key={msg.id}
              message={msg.message}
              isMe={msg.isMe}
              senderName={msg.isMe ? null : msg.senderName}
              time={formatTime(msg.createdAt)}
            />
          ))}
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

        {/* Input area */}
        <div className="flex items-center gap-2 pt-2 border-t" data-testid="chat-input-area">
          <Input
            ref={inputRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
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
