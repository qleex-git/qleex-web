'use client'

import { useMemo, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useChatInbox, CHAT_INBOX_KEY, CHAT_UNREAD_TOTAL_KEY } from '@/hooks/useChatInbox'
import { ChatInboxRow } from '@/components/shared/ChatInboxRow'
import { ChatSheet } from '@/components/shared/ChatSheet'
import { Button } from '@/components/ui/button'
import { bookingsApi } from '@/lib/api'
import { Loader2, MessageSquare } from 'lucide-react'
import type { ChatInboxRow as Row } from '@/types/api'

/**
 * Unified conversation list for the /chats tab. Reused by both the client and master
 * surfaces — conversations are per-booking, so a second booking with the same peer is a
 * distinct row. Opening a row mounts the existing ChatSheet for that booking.
 */
export function ChatInboxList() {
  const qc = useQueryClient()
  const router = useRouter()
  const { data, isLoading, isError, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } = useChatInbox()
  const [selected, setSelected] = useState<Row | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)

  const handleConfirmBooking = useCallback(async (bookingId: string) => {
    try {
      await bookingsApi.confirm(bookingId)
      toast.success('Запись подтверждена')
      qc.invalidateQueries({ queryKey: ['chat', bookingId] })
      qc.invalidateQueries({ queryKey: CHAT_INBOX_KEY })
      qc.invalidateQueries({ queryKey: ['bookings'] })
    } catch {
      toast.error('Не удалось подтвердить запись')
    }
  }, [qc])

  const rows = useMemo(() => data?.pages.flatMap((p) => p.rows) ?? [], [data])

  const handleOpen = useCallback((row: Row) => {
    setSelected(row)
    setSheetOpen(true)
  }, [])

  const handleSheetChange = useCallback((open: boolean) => {
    setSheetOpen(open)
    if (!open) {
      // Reading a conversation moves its read cursor — refresh the list + badge.
      qc.invalidateQueries({ queryKey: CHAT_INBOX_KEY })
      qc.invalidateQueries({ queryKey: CHAT_UNREAD_TOTAL_KEY })
    }
  }, [qc])

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16" data-testid="chat-inbox-loading">
        <Loader2 className="size-6 animate-spin text-text-muted" />
      </div>
    )
  }

  if (isError) {
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-center" data-testid="chat-inbox-error">
        <p className="text-sm text-text-muted">Не удалось загрузить чаты</p>
        <Button variant="outline" size="sm" onClick={() => refetch()}>Повторить</Button>
      </div>
    )
  }

  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-center" data-testid="chat-inbox-empty">
        <MessageSquare className="size-10 text-text-muted/50" />
        <p className="text-sm text-text-muted">Нет диалогов</p>
      </div>
    )
  }

  return (
    <>
      <div className="divide-y divide-border" data-testid="chat-inbox-list">
        {rows.map((row) => (
          <ChatInboxRow key={row.threadId} row={row} onOpen={handleOpen} />
        ))}
      </div>

      {hasNextPage && (
        <div className="flex justify-center py-4">
          <Button variant="ghost" size="sm" onClick={() => fetchNextPage()} disabled={isFetchingNextPage}>
            {isFetchingNextPage ? <Loader2 className="size-4 animate-spin" /> : 'Показать ещё'}
          </Button>
        </div>
      )}

      <ChatSheet
        bookingId={selected?.bookingId ?? null}
        title={selected?.peerName ?? 'Чат'}
        fallbackWritable={selected?.chatWritable}
        bookingStatus={selected?.bookingStatus}
        onConfirmBooking={selected ? () => handleConfirmBooking(selected.bookingId) : undefined}
        onOpenClientCard={() => router.push('/clients')}
        open={sheetOpen}
        onOpenChange={handleSheetChange}
      />
    </>
  )
}
