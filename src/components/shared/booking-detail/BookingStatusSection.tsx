'use client'

import { useState, useEffect } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { CalendarDays, CalendarPlus, Clock } from 'lucide-react'
import { cn } from '@/lib/utils'
import { showPaymentProcessingUi, showPromoCodesUi } from '@/lib/payment-visibility'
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
      <div data-testid="detail-service-section" className="rounded-xl border p-3 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <p data-testid="detail-service-title" className="flex-1 min-w-0 truncate font-medium">{booking.serviceTitle}</p>
          {booking.service && booking.service.price > 0 && (
            <Badge variant="secondary" className="rounded-xl text-sm font-semibold px-2.5 shrink-0">
              {booking.service.price} ₽
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-4 text-sm text-text-muted">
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
          <p className="text-xs text-text-muted">
            {booking.service.durationMinutes} мин
          </p>
        )}
      </div>

      {/* Live flow banner */}
      {booking.status === 'CLIENT_ARRIVED' && booking.arrivedAt && (
        <LiveFlowBanner arrivedAt={booking.arrivedAt} plannedDurationMinutes={booking.service?.durationMinutes ?? 0} />
      )}

      {/* Completed duration */}
      {booking.status === 'COMPLETED' && booking.arrivedAt && (
        <div className="rounded-xl border border-state-success/20 bg-state-success/5 p-3 flex items-center gap-2">
          <Clock size={14} className="text-state-success" />
          <p className="text-[13px] text-foreground">
            Длительность: {Math.round((new Date(booking.endsAt).getTime() - new Date(booking.arrivedAt).getTime()) / 60000)} мин
            <span className="text-foreground/50"> (запланировано {booking.service?.durationMinutes ?? 0} мин)</span>
          </p>
        </div>
      )}

      {/* Booking number */}
      {sm.bookingNumber && (
        <p data-testid="detail-booking-number" className="text-xs text-text-muted font-mono">Запись {sm.bookingNumber}</p>
      )}

      {/* Status badges */}
      <div data-testid="detail-status-section" className="space-y-1">
        <div className="flex items-center gap-1.5 flex-wrap">
          <Badge variant={sm.statusVariant as 'default' | 'secondary' | 'destructive' | 'outline'} className="text-xs">
            {sm.statusLabel}
          </Badge>
          {showPaymentProcessingUi() && sm.paymentStatusLabel && (
            <Badge data-testid="detail-payment-status" variant={sm.paymentStatusVariant as 'default' | 'secondary' | 'destructive' | 'outline'} className="text-xs">
              {sm.paymentStatusLabel}
            </Badge>
          )}
        </div>
        <p data-testid="detail-status-explain" className="text-sm text-text-muted">
          {sm.statusExplain}
        </p>
      </div>

      {/* Cancellation info */}
      {sm.showCancellationInfo && (
        <p data-testid="detail-cancellation-info" className="text-xs text-text-muted rounded-lg bg-surface-tinted px-3 py-2">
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
        <div data-testid="detail-client-request" className="rounded-lg bg-surface-tinted px-3 py-2">
          <p className="text-xs font-medium text-text-muted mb-0.5">Пожелания клиента</p>
          <p className="text-sm">{sm.clientRequest}</p>
        </div>
      )}

      {/* Calendar download */}
      {sm.isActive || booking.status === 'COMPLETED' || booking.status === 'NO_SHOW' ? (
        <button
          data-testid="detail-calendar-btn"
          onClick={onDownloadCalendar}
          disabled={calLoading}
          className="flex items-center justify-center gap-2 w-full rounded-xl border px-4 py-2.5 text-sm font-medium hover:bg-surface-tinted transition-colors disabled:opacity-50"
        >
          <CalendarPlus size={16} />
          {calLoading ? 'Загрузка...' : 'Добавить в календарь'}
        </button>
      ) : null}

      {/* Payment button */}
      {showPaymentProcessingUi() && pm.showPayButton && (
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
      {showPromoCodesUi() && pm.showPromo && (
        <p data-testid="detail-promo-discount" className="text-sm text-green-600 dark:text-green-400 text-center font-medium">
          Скидка {pm.promoDiscount} ₽ · {pm.promoCode}
        </p>
      )}

      {/* Payment breakdown */}
      {showPaymentProcessingUi() && pm.showBreakdown && (
        <>
          {pm.paymentModeLabel && (
            <p data-testid="detail-payment-mode" className="text-xs text-text-muted text-center">
              Способ оплаты: {pm.paymentModeLabel}
            </p>
          )}
          <p data-testid="detail-payment-breakdown" className="text-xs text-text-muted text-center">
            {pm.breakdownLabel}
          </p>
        </>
      )}
    </>
  )
}

function LiveFlowBanner({ arrivedAt, plannedDurationMinutes }: { arrivedAt: string; plannedDurationMinutes: number }) {
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    const start = new Date(arrivedAt).getTime()
    const tick = () => setElapsed(Math.floor((Date.now() - start) / 60000))
    tick()
    const id = setInterval(tick, 60000) // update every 60s
    return () => clearInterval(id)
  }, [arrivedAt])

  const isOverdue = elapsed > plannedDurationMinutes
  const overrunMinutes = elapsed - plannedDurationMinutes

  return (
    <div
      data-testid="live-flow-banner"
      className={cn(
        'rounded-xl border p-3 flex items-center gap-2.5',
        isOverdue ? 'border-amber-300/50 bg-amber-50' : 'border-state-success/20 bg-state-success/5',
      )}
    >
      <div className={cn('relative flex h-3 w-3 shrink-0', !isOverdue && 'animate-pulse')}>
        <span className={cn(
          'absolute inline-flex h-full w-full rounded-full opacity-75',
          isOverdue ? 'bg-amber-400 animate-ping' : 'bg-state-success animate-ping',
        )} />
        <span className={cn('relative inline-flex h-3 w-3 rounded-full', isOverdue ? 'bg-amber-500' : 'bg-state-success')} />
      </div>
      <div>
        <p className={cn('text-[13px] font-medium', isOverdue ? 'text-amber-700' : 'text-state-success')}>
          {isOverdue ? `Превышение • +${overrunMinutes} мин` : `Услуга в процессе • ${elapsed} мин`}
        </p>
        {!isOverdue && (
          <p className="text-[11px] text-foreground/40">запланировано {plannedDurationMinutes} мин</p>
        )}
      </div>
    </div>
  )
}
