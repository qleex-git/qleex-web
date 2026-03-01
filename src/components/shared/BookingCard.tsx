'use client'

import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { ReviewForm } from '@/components/shared/ReviewForm'
import type { Booking, PaymentStatus } from '@/types/api'
import { useCancelBooking } from '@/hooks/useBookings'
import { usePayment } from '@/hooks/usePayment'
import { CalendarDays, Clock } from 'lucide-react'

const STATUS_LABELS: Record<Booking['status'], string> = {
  PENDING: 'Ожидает подтверждения',
  CONFIRMED: 'Подтверждена',
  COMPLETED: 'Завершена',
  CANCELLED: 'Отменена',
  NO_SHOW: 'Клиент не пришёл',
}

const STATUS_VARIANTS: Record<
  Booking['status'],
  'default' | 'secondary' | 'destructive' | 'outline'
> = {
  PENDING: 'secondary',
  CONFIRMED: 'default',
  COMPLETED: 'outline',
  CANCELLED: 'destructive',
  NO_SHOW: 'destructive',
}

const PAYMENT_LABELS: Partial<Record<PaymentStatus, string>> = {
  CREATING: 'Создаётся...',
  PENDING:  'Ожидает оплаты',
  CAPTURED: 'Оплачено',
  REFUNDED: 'Возврат',
  FAILED:   'Ошибка оплаты',
  CANCELED: 'Отменена',
}

const PAYMENT_VARIANTS: Partial<Record<PaymentStatus, 'default' | 'secondary' | 'destructive' | 'outline'>> = {
  CREATING: 'secondary',
  PENDING:  'secondary',
  CAPTURED: 'default',
  REFUNDED: 'outline',
  FAILED:   'destructive',
  CANCELED: 'destructive',
}

function formatDateTime(iso: string) {
  const d = new Date(iso)
  return {
    date: d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', weekday: 'short' }),
    time: d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
  }
}

export function BookingCard({
  booking,
  role = 'CLIENT',
}: {
  booking: Booking
  role?: 'CLIENT' | 'MASTER'
}) {
  const cancel = useCancelBooking()
  const { state: payState, redirectToPayment } = usePayment()
  const [reviewOpen, setReviewOpen] = useState(false)
  const { date, time } = formatDateTime(booking.startsAt)
  const endTime = new Date(booking.endsAt).toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
  })
  const canCancel =
    role === 'CLIENT' && (booking.status === 'PENDING' || booking.status === 'CONFIRMED')

  return (
    <div data-testid={`booking-card-${booking.id}`} className="rounded-2xl border bg-card p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p data-testid="booking-card-master" className="font-semibold">
            {role === 'CLIENT' ? booking.masterName : `Клиент #${booking.clientId.slice(0, 6)}`}
          </p>
          <p data-testid="booking-card-service" className="text-sm text-muted-foreground">{booking.serviceTitle}</p>
        </div>
        <div className="flex flex-col items-end gap-1 shrink-0">
          <Badge data-testid="booking-card-status" variant={STATUS_VARIANTS[booking.status]} className="text-xs">
            {STATUS_LABELS[booking.status]}
          </Badge>
          {booking.status === 'CANCELLED' && booking.lateCancellation && (
            <Badge variant="destructive" className="text-xs">
              Поздняя отмена
            </Badge>
          )}
          {booking.paymentStatus && PAYMENT_LABELS[booking.paymentStatus] && (
            <Badge variant={PAYMENT_VARIANTS[booking.paymentStatus] ?? 'secondary'} className="text-xs">
              {PAYMENT_LABELS[booking.paymentStatus]}
            </Badge>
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

      {canCancel && (
        <Button
          data-testid="booking-card-cancel-btn"
          variant="outline"
          size="sm"
          className="w-full rounded-xl text-destructive border-destructive/30 hover:bg-destructive/5"
          onClick={() => cancel.mutate({ id: booking.id })}
          disabled={cancel.isPending}
        >
          {cancel.isPending ? 'Отменяем...' : 'Отменить запись'}
        </Button>
      )}

      {role === 'CLIENT' &&
        booking.paymentStatus === 'PENDING' &&
        booking.depositConfirmationUrl && (
          <Button
            size="sm"
            className="w-full rounded-xl"
            disabled={payState === 'redirecting'}
            onClick={() => redirectToPayment(booking)}
          >
            {payState === 'redirecting' ? 'Перенаправляем...' : 'Оплатить'}
          </Button>
        )}

      {role === 'CLIENT' && booking.status === 'COMPLETED' && (
        <>
          <Button
            variant="outline"
            size="sm"
            className="w-full rounded-xl"
            onClick={() => setReviewOpen(true)}
          >
            Оставить отзыв
          </Button>
          <Sheet open={reviewOpen} onOpenChange={setReviewOpen}>
            <SheetContent side="bottom" className="rounded-t-2xl">
              <SheetHeader>
                <SheetTitle>Отзыв о визите</SheetTitle>
              </SheetHeader>
              <div className="py-4">
                <ReviewForm
                  bookingId={booking.id}
                  onSuccess={() => setReviewOpen(false)}
                />
              </div>
            </SheetContent>
          </Sheet>
        </>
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
