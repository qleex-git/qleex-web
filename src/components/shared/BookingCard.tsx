'use client'

import { useState, useRef, useEffect } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import dynamic from 'next/dynamic'

const ReviewForm = dynamic(
  () => import('@/components/shared/ReviewForm').then(m => ({ default: m.ReviewForm })),
  { ssr: false, loading: () => <div className="space-y-3 py-2">
    <div className="h-5 w-24 bg-muted rounded animate-pulse" />
    <div className="h-24 w-full bg-muted rounded-xl animate-pulse" />
    <div className="h-10 w-full bg-muted rounded-xl animate-pulse" />
  </div> }
)
import { useMotion } from '@/components/shared/MotionProvider'
import { useSeenIds } from '@/hooks/useSeenIds'
import { useBookingLock } from '@/hooks/useBookingLock'
import { cardEnter, statusHighlight } from '@/lib/motion'
import { cn } from '@/lib/utils'
import { BOOKING_STATUS_META, PAYMENT_STATUS_META } from '@/features/bookings/statusMeta'
import type { Booking } from '@/types/api'
import { useCancelBooking } from '@/hooks/useBookings'
import { usePayment } from '@/hooks/usePayment'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { AlertTriangle, CalendarDays, Clock, CreditCard, Loader2, MessageCircle, Star } from 'lucide-react'


// Module-level status tracking for highlight detection (no ref in render, no setState in effect)
const prevStatuses = new Map<string, string>()

function useStatusHighlight(id: string, status: string): boolean {
  const prev = prevStatuses.get(id)
  const changed = prev != null && prev !== status
  prevStatuses.set(id, status)
  return changed
}

function formatDateTime(iso: string) {
  const d = new Date(iso)
  return {
    date: d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', weekday: 'short' }),
    time: d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
  }
}

function initials(name: string) {
  return name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()
}

export function BookingCard({
  booking,
  role = 'CLIENT',
  index,
  onTap,
}: {
  booking: Booking
  role?: 'CLIENT' | 'MASTER'
  index?: number
  onTap?: () => void
}) {
  const cancel = useCancelBooking()
  const { state: payState, redirectToPayment } = usePayment()
  const [reviewOpen, setReviewOpen] = useState(false)
  const reviewBtnRef = useRef<HTMLButtonElement>(null)
  const { motionOK } = useMotion()
  const { isSeen, markSeen } = useSeenIds('bookings')
  const { isLocked, getAction } = useBookingLock()
  const locked = isLocked(booking.id)
  const motion = cardEnter({ index, motionOK, seen: isSeen(booking.id) })

  // Status highlight: track via external map to avoid ref in render / setState in effect
  const shouldHighlight = useStatusHighlight(booking.id, booking.status)

  useEffect(() => { if (!motionOK) markSeen(booking.id) }, [motionOK, booking.id, markSeen])

  const { date, time } = formatDateTime(booking.startsAt)
  const endTime = new Date(booking.endsAt).toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
  })
  const canCancel = role === 'CLIENT' && booking.canCancel

  return (
    <div
      data-testid={`booking-card-${booking.id}`}
      role={onTap ? 'button' : undefined}
      tabIndex={onTap ? 0 : undefined}
      onClick={onTap}
      onKeyDown={onTap ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onTap() } } : undefined}
      className={cn(
        'rounded-2xl border bg-card p-4 space-y-3',
        onTap && 'cursor-pointer hover:shadow-md transition-shadow',
        motion.className,
        shouldHighlight && statusHighlight(motionOK),
      )}
      style={motion.style}
      onAnimationEnd={() => markSeen(booking.id)}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-3 min-w-0">
          {role === 'CLIENT' && booking.master && (
            <Avatar data-testid="booking-card-avatar" className="h-10 w-10 shrink-0">
              <AvatarImage src={booking.master.avatarUrl} alt={booking.masterName} />
              <AvatarFallback className="bg-primary/10 text-primary text-sm font-semibold">
                {initials(booking.masterName)}
              </AvatarFallback>
            </Avatar>
          )}
          {role === 'MASTER' && (
            <Avatar data-testid="booking-card-avatar" className="h-10 w-10 shrink-0">
              {booking.client?.avatarUrl && <AvatarImage src={booking.client.avatarUrl} alt={booking.client?.name ?? 'Клиент'} />}
              <AvatarFallback className="bg-primary/10 text-primary text-sm font-semibold">
                {initials(booking.client?.name ?? 'К')}
              </AvatarFallback>
            </Avatar>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-1">
              <p data-testid="booking-card-master" className="font-semibold truncate">
                {role === 'CLIENT' ? booking.masterName : (booking.client?.name || 'Клиент')}
              </p>
              {role === 'MASTER' && booking.client?.riskLevel && booking.client.riskLevel !== 'NONE' && (
                <AlertTriangle
                  data-testid="client-warning-icon"
                  size={14}
                  className={cn('shrink-0', booking.client.riskLevel === 'HIGH' ? 'text-destructive' : 'text-amber-500')}
                />
              )}
            </div>
            <p data-testid="booking-card-service" className="text-sm text-muted-foreground truncate">{booking.serviceTitle}</p>
            {role === 'MASTER' && booking.client?.signals && booking.client.signals.length > 0 && (
              <p data-testid="booking-card-signal" className="text-xs text-muted-foreground truncate">
                {booking.client.signals.includes('trusted_regular') && 'Постоянный клиент'}
                {booking.client.signals.includes('returning_client') && !booking.client.signals.includes('trusted_regular') && 'Уже был у вас'}
                {booking.client.signals.includes('frequent_no_show') && `${booking.client.recentNoShowCount} неявок`}
                {booking.client.signals.includes('frequent_late_cancel') && !booking.client.signals.includes('frequent_no_show') && `${booking.client.lateCancellationCount} поздних отмен`}
              </p>
            )}
          </div>
        </div>
        <div className="flex flex-col items-end gap-1 shrink-0">
          {locked && (
            <span role="status" className="text-xs text-muted-foreground animate-pulse">
              Синхронизация
            </span>
          )}
          <Badge data-testid="booking-card-status" variant={BOOKING_STATUS_META[booking.status].variant} className="text-xs">
            {BOOKING_STATUS_META[booking.status].label}
          </Badge>
          {booking.status === 'CANCELLED' && booking.lateCancellation && (
            <Badge variant="destructive" className="text-xs">
              Поздняя отмена
            </Badge>
          )}
          {booking.paymentStatus && PAYMENT_STATUS_META[booking.paymentStatus] && (
            <Badge variant={PAYMENT_STATUS_META[booking.paymentStatus]!.variant} className="text-xs">
              {PAYMENT_STATUS_META[booking.paymentStatus]!.label}
            </Badge>
          )}
          {(booking.unreadChatCount ?? 0) > 0 && (
            <span data-testid="chat-unread-dot" className="flex items-center gap-1 text-xs text-primary">
              <MessageCircle size={12} />
              <span>{booking.unreadChatCount}</span>
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-4 text-sm text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <CalendarDays size={14} />
          {date}
        </span>
        <span className="flex items-center gap-1.5">
          <Clock size={14} />
          {time}–{endTime}
        </span>
      </div>

      {booking.cancellation?.message && (booking.status === 'PENDING' || booking.status === 'CONFIRMED') && (
        <p data-testid="booking-card-cancel-info" className="text-xs text-muted-foreground">
          {booking.cancellation.message}
        </p>
      )}

      {canCancel && (
        <Button
          data-testid="booking-card-cancel-btn"
          variant="outline"
          className="w-full rounded-xl text-destructive border-destructive/30 hover:bg-destructive/5"
          onClick={(e) => { e.stopPropagation(); cancel.mutate({ id: booking.id }) }}
          disabled={locked || cancel.isPending}
        >
          {getAction(booking.id) === 'cancel'
            ? <><Loader2 className="size-4 animate-spin mr-1.5" />Отменяем…</>
            : 'Отменить запись'}
        </Button>
      )}

      {role === 'CLIENT' &&
        booking.paymentStatus === 'PENDING' &&
        booking.depositConfirmationUrl && (
          <Button
            className="w-full rounded-xl"
            disabled={payState === 'redirecting'}
            onClick={(e) => { e.stopPropagation(); redirectToPayment(booking) }}
          >
            {payState === 'redirecting' ? 'Перенаправляем...' : 'Оплатить'}
          </Button>
        )}

      {role === 'CLIENT' && booking.canReview && (
        <>
          <Button
            ref={reviewBtnRef}
            variant="outline"
            className="w-full rounded-xl"
            onClick={(e) => { e.stopPropagation(); setReviewOpen(true) }}
          >
            Оставить отзыв
          </Button>
          <ResponsiveSheet
            open={reviewOpen}
            onOpenChange={setReviewOpen}
            title="Отзыв о визите"
            context="review"
            triggerRef={reviewBtnRef}
          >
            <div className="py-4">
              <ReviewForm
                bookingId={booking.id}
                onSuccess={() => setReviewOpen(false)}
              />
            </div>
          </ResponsiveSheet>
        </>
      )}

      {booking.receipt && (
        <div data-testid="booking-card-receipt" className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <CreditCard size={12} />
          <span>{booking.receipt.total.toLocaleString('ru-RU')} ₽</span>
          {booking.receipt.cardLast4 && (
            <span>· {booking.receipt.cardType ?? 'Карта'} •••• {booking.receipt.cardLast4}</span>
          )}
        </div>
      )}

      {role === 'CLIENT' && booking.review && (
        <div data-testid="booking-card-review" className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <div className="flex items-center gap-0.5">
            {[1, 2, 3, 4, 5].map((s) => (
              <Star key={s} size={10} className={cn(s <= booking.review!.rating ? 'text-amber-400 fill-amber-400' : 'text-muted-foreground/30')} />
            ))}
          </div>
          <span>Ваш отзыв</span>
          {booking.review.masterReply && <span className="text-primary">· есть ответ</span>}
        </div>
      )}
    </div>
  )
}

export function BookingCardSkeleton() {
  return (
    <div className="rounded-2xl border bg-card p-4 space-y-3">
      <div className="flex justify-between">
        <div className="space-y-1.5">
          <div className="h-4 w-32 bg-muted rounded animate-pulse" />
          <div className="h-3 w-24 bg-muted rounded animate-pulse" />
        </div>
        <div className="h-5 w-20 bg-muted rounded-full animate-pulse" />
      </div>
      <div className="flex gap-4">
        <div className="h-3 w-24 bg-muted rounded animate-pulse" />
        <div className="h-3 w-16 bg-muted rounded animate-pulse" />
      </div>
    </div>
  )
}
