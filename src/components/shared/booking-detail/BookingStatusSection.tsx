'use client'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { CalendarDays, CalendarPlus, Clock } from 'lucide-react'
import type { Booking } from '@/types/api'
import type { PaymentState } from '@/hooks/usePayment'
import type { StatusModel, PaymentModel } from './bookingPolicy'

interface BookingStatusSectionProps {
  booking: Booking
  statusModel: StatusModel
  paymentModel: PaymentModel
  calLoading: boolean
  payState: PaymentState
  onDownloadCalendar: () => void
  onPayment: () => void
}

export function BookingStatusSection({
  booking,
  statusModel: sm,
  paymentModel: pm,
  calLoading,
  payState,
  onDownloadCalendar,
  onPayment,
}: BookingStatusSectionProps) {
  return (
    <>
      {/* Service card */}
      <div data-testid="detail-service-section" className="rounded-xl border border-border p-3 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <p data-testid="detail-service-title" className="font-medium">{booking.serviceTitle}</p>
          {booking.service && booking.service.price > 0 && (
            <Badge variant="secondary" className="rounded-xl text-sm font-semibold px-2.5 shrink-0">
              {booking.service.price} ₽
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-4 text-sm text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <CalendarDays size={14} />
            {sm.dateDisplay}
          </span>
          <span className="flex items-center gap-1.5">
            <Clock size={14} />
            {sm.timeDisplay}–{sm.endTime}
          </span>
        </div>
        {booking.service && (
          <p className="text-xs text-muted-foreground">
            {booking.service.durationMinutes} мин
          </p>
        )}
      </div>

      {/* Booking number */}
      {sm.bookingNumber && (
        <p data-testid="detail-booking-number" className="text-xs text-muted-foreground font-mono">Запись {sm.bookingNumber}</p>
      )}

      {/* Status badges */}
      <div data-testid="detail-status-section" className="space-y-1">
        <div className="flex items-center gap-1.5 flex-wrap">
          <Badge variant={sm.statusVariant as 'default' | 'secondary' | 'destructive' | 'outline'} className="text-xs">
            {sm.statusLabel}
          </Badge>
          {sm.paymentStatusLabel && (
            <Badge data-testid="detail-payment-status" variant={sm.paymentStatusVariant as 'default' | 'secondary' | 'destructive' | 'outline'} className="text-xs">
              {sm.paymentStatusLabel}
            </Badge>
          )}
        </div>
        <p data-testid="detail-status-explain" className="text-sm text-muted-foreground">
          {sm.statusExplain}
        </p>
      </div>

      {/* Cancellation info */}
      {sm.showCancellationInfo && (
        <p data-testid="detail-cancellation-info" className="text-xs text-muted-foreground rounded-lg bg-secondary/50 px-3 py-2">
          {sm.cancellationMessage}
        </p>
      )}

      {/* Late cancellation */}
      {sm.showLateCancellation && (
        <Badge variant="destructive" className="text-xs">
          Поздняя отмена
        </Badge>
      )}

      {/* Client request */}
      {sm.clientRequest && (
        <div data-testid="detail-client-request" className="rounded-lg bg-secondary/50 px-3 py-2">
          <p className="text-xs font-medium text-muted-foreground mb-0.5">Пожелания клиента</p>
          <p className="text-sm">{sm.clientRequest}</p>
        </div>
      )}

      {/* Calendar download */}
      {sm.isActive || booking.status === 'COMPLETED' || booking.status === 'NO_SHOW' ? (
        <button
          data-testid="detail-calendar-btn"
          onClick={onDownloadCalendar}
          disabled={calLoading}
          className="flex items-center justify-center gap-2 w-full rounded-xl border border-border px-4 py-2.5 text-sm font-medium hover:bg-muted transition-colors duration-[--duration-micro] disabled:opacity-50"
        >
          <CalendarPlus size={16} />
          {calLoading ? 'Загрузка...' : 'Добавить в календарь'}
        </button>
      ) : null}

      {/* Payment button */}
      {pm.showPayButton && (
        <Button
          data-testid="detail-pay-btn"
          className="w-full rounded-xl"
          disabled={payState === 'redirecting'}
          onClick={onPayment}
        >
          {payState === 'redirecting' ? 'Перенаправляем...' : 'Оплатить'}
        </Button>
      )}

      {/* Promo discount */}
      {pm.showPromo && (
        <p data-testid="detail-promo-discount" className="text-sm text-green-600 dark:text-green-400 text-center font-medium">
          Скидка {pm.promoDiscount} ₽ · {pm.promoCode}
        </p>
      )}

      {/* Payment breakdown */}
      {pm.showBreakdown && (
        <>
          {pm.paymentModeLabel && (
            <p data-testid="detail-payment-mode" className="text-xs text-muted-foreground text-center">
              Способ оплаты: {pm.paymentModeLabel}
            </p>
          )}
          <p data-testid="detail-payment-breakdown" className="text-xs text-muted-foreground text-center">
            {pm.breakdownLabel}
          </p>
        </>
      )}
    </>
  )
}
