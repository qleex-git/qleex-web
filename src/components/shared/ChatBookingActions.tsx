'use client'

import { useState } from 'react'
import dynamic from 'next/dynamic'
import { useRouter } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import { ConfirmDestructiveDialog } from '@/components/shared/ConfirmDestructiveDialog'
import { resolveActionsModel } from '@/components/shared/booking-detail/bookingPolicy'
import { useCancelBooking, useCompleteBooking } from '@/hooks/useBookings'
import { track } from '@/lib/analytics'
import type { Booking } from '@/types/api'

const ReviewForm = dynamic(
  () => import('@/components/shared/ReviewForm').then((m) => ({ default: m.ReviewForm })),
  { ssr: false },
)
const RescheduleSheet = dynamic(
  () => import('@/components/shared/RescheduleSheet').then((m) => ({ default: m.RescheduleSheet })),
  { ssr: false },
)

/**
 * Milestone B — inline booking actions in the chat header.
 *
 * Reuses the SAME flows as the booking-detail card (no logic fork): the
 * `resolveActionsModel` policy decides which actions apply, the mutation
 * hooks own their own optimistic lock + 409/error toasts + rollback, and
 * Reschedule/Review open the canonical sub-sheets. Destructive actions
 * (cancel / complete) always go through a confirm dialog — never one-tap.
 *
 * Self-contained: the parent passes the already-fetched `booking` (the
 * ChatSheet query) so we don't double-fetch. Renders nothing when the
 * model yields no applicable actions.
 */
interface ChatBookingActionsProps {
  booking: Booking
  viewerRole: 'CLIENT' | 'MASTER'
  /** Close the chat sheet before navigating away (rebook). */
  onNavigateAway: () => void
  /** Master-only: open the client card (reuses ChatSheet's handler). */
  onOpenClientCard?: () => void
}

export function ChatBookingActions({ booking, viewerRole, onNavigateAway, onOpenClientCard }: ChatBookingActionsProps) {
  const router = useRouter()
  const qc = useQueryClient()
  const cancel = useCancelBooking()
  const complete = useCompleteBooking()
  const [reviewOpen, setReviewOpen] = useState(false)
  const [rescheduleOpen, setRescheduleOpen] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [completeOpen, setCompleteOpen] = useState(false)

  const am = resolveActionsModel(booking, viewerRole)

  // Refresh the surfaces a lifecycle change touches so the actions row,
  // the chat thread (system cards) and the bookings list all re-resolve.
  function refresh() {
    qc.invalidateQueries({ queryKey: ['bookings', 'byId', booking.id] })
    qc.invalidateQueries({ queryKey: ['chat', booking.id] })
    qc.invalidateQueries({ queryKey: ['bookings'] })
  }

  function handleRebook() {
    onNavigateAway()
    const mid = booking.master?.id ?? booking.masterId
    const sid = booking.service?.id
    const url = sid ? `/masters/${mid}?serviceId=${sid}&source=rebook` : `/masters/${mid}`
    track('booking_rebook', { bookingId: booking.id, source: 'chat' })
    router.push(url)
  }

  // Priority order: safe/positive actions first, destructive last (low emphasis).
  const items: Array<{ key: string; label: string; onClick: () => void; variant?: 'outline' | 'ghost'; destructive?: boolean }> = []
  if (am.canBookAgain) items.push({ key: 'rebook', label: 'Записаться снова', onClick: handleRebook })
  if (am.canReview) items.push({ key: 'review', label: 'Оставить отзыв', onClick: () => setReviewOpen(true) })
  if (am.canReschedule) items.push({ key: 'reschedule', label: 'Перенести', onClick: () => setRescheduleOpen(true), variant: 'outline' })
  if (am.canComplete) items.push({ key: 'complete', label: 'Завершить', onClick: () => setCompleteOpen(true) })
  if (onOpenClientCard && am.showClientCard) items.push({ key: 'client-card', label: 'Карточка клиента', onClick: onOpenClientCard, variant: 'outline' })
  if (am.canCancel) items.push({ key: 'cancel', label: 'Отменить', onClick: () => setCancelOpen(true), variant: 'ghost', destructive: true })

  if (items.length === 0) return null

  return (
    <>
      <div className="mb-2 flex items-center gap-1.5 overflow-x-auto pb-0.5" data-testid="chat-booking-actions">
        {items.map((it) => (
          <Button
            key={it.key}
            size="sm"
            variant={it.variant ?? (it.key === items[0]?.key ? 'default' : 'outline')}
            onClick={it.onClick}
            className={it.destructive ? 'shrink-0 rounded-lg text-red-600' : 'shrink-0 rounded-lg'}
            data-testid={`chat-action-${it.key}`}
          >
            {it.label}
          </Button>
        ))}
      </div>

      {/* Review — canonical form, same as the booking-detail card */}
      {am.canReview && (
        <ResponsiveSheet open={reviewOpen} onOpenChange={setReviewOpen} title="Отзыв о визите" context="review-detail">
          <div className="py-4">
            <ReviewForm
              bookingId={booking.id}
              onSuccess={() => {
                setReviewOpen(false)
                refresh()
                toast.success('Спасибо за отзыв!')
              }}
            />
          </div>
        </ResponsiveSheet>
      )}

      {/* Reschedule — sub-sheet confirms on its own */}
      {am.canReschedule && (
        <ResponsiveSheet open={rescheduleOpen} onOpenChange={setRescheduleOpen} title="Перенос записи" context="reschedule">
          <RescheduleSheet
            booking={booking}
            masterTimezone={booking.master?.timezone ?? 'Europe/Moscow'}
            onSuccess={() => {
              setRescheduleOpen(false)
              refresh()
              toast.success('Запись перенесена!')
            }}
          />
        </ResponsiveSheet>
      )}

      {/* Destructive — cancel (client) behind a confirm dialog, never one-tap */}
      <ConfirmDestructiveDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title="Отменить запись?"
        description="Запись будет отменена. Это действие нельзя отменить."
        confirmLabel="Да, отменить"
        pendingLabel="Отмена…"
        pending={cancel.isPending}
        onConfirm={() =>
          cancel.mutate(
            { id: booking.id },
            { onSuccess: () => { setCancelOpen(false); refresh() } },
          )
        }
        testId="chat-cancel"
      />

      {/* Destructive — complete (master) behind a confirm dialog */}
      <ConfirmDestructiveDialog
        open={completeOpen}
        onOpenChange={setCompleteOpen}
        title="Завершить запись?"
        description="Отметить визит как состоявшийся."
        confirmLabel="Завершить"
        pendingLabel="Сохраняем…"
        pending={complete.isPending}
        onConfirm={() =>
          complete.mutate(booking.id, { onSuccess: () => { setCompleteOpen(false); refresh() } })
        }
        testId="chat-complete"
      />
    </>
  )
}
