'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { adminApi } from '@/lib/admin-api'

function formatTime(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

const ROLE_LABEL: Record<string, string> = { CLIENT: 'Клиент', MASTER: 'Мастер', SYSTEM: 'Система' }

/**
 * Read-only booking chat for dispute review / moderation. Lazy: only fetches (and triggers the
 * audited VIEW_BOOKING_CHAT read) when the operator expands it.
 */
export function BookingChatViewer({ bookingId }: { bookingId: string }) {
  const [open, setOpen] = useState(false)
  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin', 'booking-chat', bookingId],
    queryFn: () => adminApi.bookingChat(bookingId).then((r) => r.data.data ?? []),
    enabled: open,
  })

  return (
    <div className="border-t pt-3">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="text-sm font-medium text-foreground hover:underline"
      >
        {open ? 'Скрыть переписку' : 'Показать переписку'}
      </button>

      {open && (
        <div className="mt-3 space-y-2">
          {isLoading && <div className="h-16 rounded-xl motion-shimmer" />}
          {isError && <p className="text-sm text-state-error">Не удалось загрузить переписку</p>}
          {!isLoading && !isError && (data?.length ?? 0) === 0 && (
            <p className="text-sm text-text-muted">Переписки нет</p>
          )}
          {(data ?? []).map((m) => (
            <div key={m.id} className="text-sm">
              <div className="flex items-center gap-2">
                <span className="font-medium">{ROLE_LABEL[m.senderRole] ?? m.senderRole}</span>
                {m.senderName && <span className="text-text-muted">{m.senderName}</span>}
                <span className="text-xs text-text-muted">{formatTime(m.createdAt)}</span>
              </div>
              <p className={m.messageType === 'SYSTEM' ? 'text-text-muted italic' : ''}>{m.message}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
