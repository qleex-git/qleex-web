'use client'

import { useRef } from 'react'
import { Trash2 } from 'lucide-react'
import { BookingCard } from '@/components/shared/BookingCard'
import { useSwipeAction } from '@/hooks/useSwipeAction'
import { useMotion } from '@/components/shared/MotionProvider'
import { track } from '@/lib/analytics'
import type { Booking } from '@/types/api'

interface SwipeableBookingCardProps {
  booking: Booking
  userRole?: 'CLIENT' | 'MASTER'
  index?: number
  onCancel: (id: string) => void
  onUndo?: (id: string) => void
  cancelPending?: boolean
  onTap?: () => void
}

const CANCELLABLE: Booking['status'][] = ['PENDING', 'CONFIRMED']

export function SwipeableBookingCard({
  booking,
  userRole = 'CLIENT',
  index,
  onCancel,
  cancelPending = false,
  onTap,
}: SwipeableBookingCardProps) {
  const cardRef = useRef<HTMLDivElement>(null)
  const { reduced } = useMotion()

  const canSwipe =
    userRole === 'CLIENT' &&
    CANCELLABLE.includes(booking.status) &&
    !cancelPending

  const { swiping, offset, revealed, close } = useSwipeAction(cardRef, {
    direction: 'left',
    threshold: 80,
    maxSwipe: 100,
    enabled: canSwipe,
  })

  function handleCancelClick() {
    track('booking_swipe_cancel_committed', { bookingId: booking.id })
    close()
    onCancel(booking.id)
  }

  return (
    <div
      ref={cardRef}
      className="relative overflow-hidden rounded-2xl"
      data-testid={`swipeable-booking-${booking.id}`}
    >
      {/* Red zone underneath */}
      <div
        aria-hidden="true"
        className="absolute inset-y-0 right-0 flex items-center justify-end bg-state-error px-4"
        style={{ width: 100 }}
      >
        <button
          tabIndex={revealed ? 0 : -1}
          onClick={handleCancelClick}
          className="flex flex-col items-center gap-1 text-white text-xs font-medium"
          aria-label="Отменить запись"
        >
          <Trash2 className="h-5 w-5" />
          Отменить
        </button>
      </div>

      {/* Sliding card */}
      <div
        style={{
          transform: `translateX(${offset}px)`,
          transition: swiping ? 'none' : reduced ? 'none' : 'transform 0.3s ease',
        }}
        onTransitionEnd={() => {
          if (revealed) {
            track('booking_swipe_cancel_revealed', { bookingId: booking.id })
          }
        }}
      >
        {/* Thread the SAME stable cancel handler into the card's inline button, so both the
            swipe and the inline "Отменить запись" route through the page-owned deferred-cancel
            (single confirm dialog, single 5s undo window) instead of a card-local hook. */}
        <BookingCard booking={booking} userRole={userRole} index={index} onTap={onTap} onCancel={onCancel} />
      </div>

      {/* A11y hint for mobile */}
      {canSwipe && (
        <span className="sr-only" aria-describedby={`swipe-hint-${booking.id}`}>
          <span id={`swipe-hint-${booking.id}`}>
            Свайпните влево для отмены
          </span>
        </span>
      )}
    </div>
  )
}
