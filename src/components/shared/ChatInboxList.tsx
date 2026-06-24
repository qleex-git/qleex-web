'use client'

import { useMemo, useState, useCallback, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useChatInbox, CHAT_INBOX_KEY, CHAT_UNREAD_TOTAL_KEY, type InboxFilter } from '@/hooks/useChatInbox'
import { useDebounce } from '@/hooks/useDebounce'
import { ChatInboxRow, type InboxAction, CHAT_STATUS_LABEL } from '@/components/shared/ChatInboxRow'
import { formatDateShort } from '@/lib/format'
import { ChatSheet } from '@/components/shared/ChatSheet'
import { PairChatSheet } from '@/components/shared/PairChatSheet'
import { isPairChatEnabled } from '@/lib/features'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { bookingsApi, chatApi } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'
import { cn } from '@/lib/utils'
import { Loader2, MessageSquare, Search } from 'lucide-react'
import type { ChatInboxRow as Row } from '@/types/api'

const TABS: { key: InboxFilter; label: string }[] = [
  { key: 'all', label: 'Все' },
  { key: 'unread', label: 'Непрочитанные' },
  { key: 'archived', label: 'Архив' },
]

/**
 * Unified conversation list for the /chats tab — reused by client and master surfaces.
 * Conversations are per-booking. Supports search, filter tabs, and per-row mute/pin/archive.
 */
export function ChatInboxList({ openThreadId }: { openThreadId?: string | null } = {}) {
  const qc = useQueryClient()
  const router = useRouter()
  const isMaster = useAuthStore((s) => s.user?.role === 'MASTER')
  const [q, setQ] = useState('')
  const debouncedQ = useDebounce(q, 300) // don't fire a request per keystroke
  const [filter, setFilter] = useState<InboxFilter>('all')
  const { data, isLoading, isError, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useChatInbox({ q: debouncedQ, filter })
  const [selected, setSelected] = useState<Row | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)

  const rows = useMemo(() => data?.pages.flatMap((p) => p.rows) ?? [], [data])

  const invalidateInbox = useCallback(() => {
    qc.invalidateQueries({ queryKey: CHAT_INBOX_KEY })
    qc.invalidateQueries({ queryKey: CHAT_UNREAD_TOTAL_KEY })
  }, [qc])

  const handleOpen = useCallback((row: Row) => { setSelected(row); setSheetOpen(true) }, [])

  // Deep-link (?thread=… from a CHAT_THREAD notification): open the matching row once it has loaded.
  // Track the last openThreadId we acted on so a NEW thread param (e.g. ?thread=Y after ?thread=X)
  // resets the guard and opens the new conversation rather than silently dropping it.
  const deepLinkOpenedForRef = useRef<string | null>(null)
  useEffect(() => {
    if (!openThreadId || rows.length === 0) return
    if (deepLinkOpenedForRef.current === openThreadId) return // already opened this thread
    const row = rows.find((r) => r.threadId === openThreadId)
    if (row) {
      deepLinkOpenedForRef.current = openThreadId
      setSelected(row)
      setSheetOpen(true)
    }
  }, [openThreadId, rows])

  const handleSheetChange = useCallback((open: boolean) => {
    setSheetOpen(open)
    if (!open) invalidateInbox()
  }, [invalidateInbox])

  const actionInFlightRef = useRef(new Set<string>())
  const handleAction = useCallback(async (row: Row, action: InboxAction) => {
    // Backend resolves the path id as a booking-id (booking thread) or a thread-id (pair-chat thread).
    const id = row.bookingId ?? row.threadId
    if (!id) return // defensive: a row with neither id (server skew) — don't hit /threads/undefined
    const key = `${id}:${action}`
    if (actionInFlightRef.current.has(key)) return // a rapid double-tap fired two block calls → two toasts
    actionInFlightRef.current.add(key)
    try {
      if (action === 'block') { await chatApi.block(id); toast.success('Пользователь заблокирован') }
      else if (action === 'unblock') { await chatApi.unblock(id) }
      else { await chatApi.toggleThreadPref(id, action) }
      qc.invalidateQueries({ queryKey: ['chat', id] }) // refresh the open thread's blocked state
      invalidateInbox()
    } catch {
      toast.error('Не удалось обновить чат')
    } finally {
      actionInFlightRef.current.delete(key)
    }
  }, [invalidateInbox, qc])

  const handleConfirmBooking = useCallback(async (bookingId: string) => {
    try {
      await bookingsApi.confirm(bookingId)
      toast.success('Запись подтверждена')
      qc.invalidateQueries({ queryKey: ['chat', bookingId] })
      qc.invalidateQueries({ queryKey: ['bookings'] })
      invalidateInbox()
    } catch {
      toast.error('Не удалось подтвердить запись')
    }
  }, [qc, invalidateInbox])

  return (
    <>
      {/* Search */}
      <div className="relative mb-2">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted" />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Поиск по чатам"
          className="rounded-xl pl-9"
          data-testid="chat-inbox-search"
        />
      </div>

      {/* Filter tabs */}
      <div className="mb-2 flex gap-1.5" data-testid="chat-inbox-tabs">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setFilter(t.key)}
            className={cn(
              'rounded-full px-3 py-1 text-xs font-medium transition-colors',
              filter === t.key ? 'bg-primary text-white' : 'bg-surface-tinted text-text-secondary hover:bg-surface',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-16" data-testid="chat-inbox-loading">
          <Loader2 className="size-6 animate-spin text-text-muted" />
        </div>
      ) : isError ? (
        <div className="flex flex-col items-center gap-3 py-16 text-center" data-testid="chat-inbox-error">
          <p className="text-sm text-text-muted">Не удалось загрузить чаты</p>
          <Button variant="outline" size="sm" onClick={() => refetch()}>Повторить</Button>
        </div>
      ) : rows.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-16 text-center" data-testid="chat-inbox-empty">
          <div className="mb-1 flex size-16 items-center justify-center rounded-full bg-surface-tinted">
            <MessageSquare className="size-7 text-primary" />
          </div>
          {filter === 'archived' ? (
            <p className="text-sm text-text-muted">Архив пуст</p>
          ) : q ? (
            <p className="text-sm text-text-muted">Ничего не найдено</p>
          ) : isMaster ? (
            <>
              <p className="font-display text-base font-semibold text-foreground">Пока нет чатов</p>
              <p className="max-w-xs text-sm text-text-muted">Здесь появятся переписки с клиентами — каждый раз, когда к вам записываются.</p>
            </>
          ) : (
            <>
              <p className="font-display text-base font-semibold text-foreground">Пока нет чатов</p>
              <p className="max-w-xs text-sm text-text-muted">Запишитесь к мастеру — и сможете обсудить детали прямо здесь.</p>
              <Button className="mt-3 rounded-full" onClick={() => router.push('/masters')}>Найти мастера</Button>
            </>
          )}
        </div>
      ) : (
        <>
          <div className="divide-y divide-border" data-testid="chat-inbox-list">
            {rows.map((row) => (
              <ChatInboxRow key={row.threadId} row={row} archivedView={filter === 'archived'} onOpen={handleOpen} onAction={handleAction} />
            ))}
          </div>
          {hasNextPage && (
            <div className="flex justify-center py-4">
              <Button variant="ghost" size="sm" onClick={() => fetchNextPage()} disabled={isFetchingNextPage}>
                {isFetchingNextPage ? <Loader2 className="size-4 animate-spin" /> : 'Показать ещё'}
              </Button>
            </div>
          )}
        </>
      )}

      {/* A row is either a booking thread (ChatSheet) or a bookingless pair-chat thread (PairChatSheet). */}
      {(() => {
        const isPairThread = !!selected && !selected.bookingId
        const bookingId = selected?.bookingId ?? null
        const contextSubtitle = selected?.serviceName
          ? `${selected.serviceName}${selected.startsAt ? ` · ${formatDateShort(selected.startsAt)}` : ''}${selected.bookingStatus ? ` · ${CHAT_STATUS_LABEL[selected.bookingStatus] ?? selected.bookingStatus}` : ''}`
          : undefined
        return (
          <>
            <ChatSheet
              bookingId={bookingId}
              title={selected?.peerName ?? 'Чат'}
              fallbackWritable={selected?.chatWritable}
              bookingStatus={selected?.bookingStatus ?? undefined}
              contextSubtitle={contextSubtitle}
              onConfirmBooking={bookingId ? () => handleConfirmBooking(bookingId) : undefined}
              onOpenClientCard={() => router.push('/clients')}
              open={sheetOpen && !isPairThread}
              onOpenChange={handleSheetChange}
            />
            {isPairChatEnabled() && (
              <PairChatSheet
                open={sheetOpen && isPairThread}
                onOpenChange={handleSheetChange}
                title={selected?.peerName ?? 'Чат'}
                threadId={isPairThread ? selected?.threadId ?? null : null}
              />
            )}
          </>
        )
      })()}
    </>
  )
}
