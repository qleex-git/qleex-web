'use client'

import { useState, useRef, useEffect } from 'react'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import { ConfirmDestructiveDialog } from '@/components/shared/ConfirmDestructiveDialog'
import dynamic from 'next/dynamic'

const ReviewForm = dynamic(
  () => import('@/components/shared/ReviewForm').then(m => ({ default: m.ReviewForm })),
  { ssr: false, loading: () => <div className="space-y-3 py-2">
    <div className="h-5 w-24 rounded motion-shimmer" />
    <div className="h-24 w-full rounded-xl motion-shimmer" />
    <div className="h-10 w-full rounded-xl motion-shimmer" />
  </div> }
)
import { useMotion } from '@/components/shared/MotionProvider'
import { useSeenIds } from '@/hooks/useSeenIds'
import { useBookingLock } from '@/hooks/useBookingLock'
import { cardEnter, statusHighlight } from '@/lib/motion'
import { cn } from '@/lib/utils'
import { BOOKING_STATUS_META, PAYMENT_STATUS_META } from '@/features/bookings/statusMeta'
import { isPaymentsEnabled } from '@/lib/payments-enabled'
import type { Booking } from '@/types/api'
import { useCancelBooking } from '@/hooks/useBookings'
import { usePayment } from '@/hooks/usePayment'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { AlertTriangle, CalendarDays, Clock, CreditCard, Loader2, MessageCircle, Star } from 'lucide-react'
import { initials } from '@/lib/format'
import { toast } from 'sonner'

/* ── Helpers ──────────────────────────────────────────────────────── */

// Derive "status just changed" flag across renders without mutating refs in the
// render body (React 19 rules-of-refs). Using setState during render is the
// officially-blessed pattern for state derived from props — React discards the
// intermediate render and does not cascade.
function useStatusHighlight(_id: string, status: string): boolean {
  const [prevStatus, setPrevStatus] = useState<string | undefined>(undefined)
  if (prevStatus !== status) {
    setPrevStatus(status)
    return prevStatus != null
  }
  return false
}

function formatDateTime(iso: string, timeZone?: string) {
  const d = new Date(iso)
  const opts: Intl.DateTimeFormatOptions = timeZone
    ? { day: 'numeric', month: 'long', weekday: 'short', timeZone }
    : { day: 'numeric', month: 'long', weekday: 'short' }
  const timeOpts: Intl.DateTimeFormatOptions = timeZone
    ? { hour: '2-digit', minute: '2-digit', timeZone }
    : { hour: '2-digit', minute: '2-digit' }
  return {
    date: d.toLocaleDateString('ru-RU', opts),
    time: d.toLocaleTimeString('ru-RU', timeOpts),
  }
}

function formatDuration(mins: number): string {
  if (mins < 60) return `${mins} мин`
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return m > 0 ? `${h} ч ${m} мин` : `${h} ч`
}

/* ── Component ────────────────────────────────────────────────────── */

export function BookingCard({
  booking,
  userRole = 'CLIENT',
  index,
  onTap,
}: {
  booking: Booking
  userRole?: 'CLIENT' | 'MASTER'
  index?: number
  onTap?: () => void
}) {
  const cancel = useCancelBooking()
  const { state: payState, redirectToPayment } = usePayment()
  const [reviewOpen, setReviewOpen] = useState(false)
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false)
  const reviewBtnRef = useRef<HTMLButtonElement>(null)
  const { motionOK } = useMotion()
  const { isSeen, markSeen } = useSeenIds('bookings')
  const { isLocked, getAction } = useBookingLock()
  const locked = isLocked(booking.id)
  const motion = cardEnter({ index, motionOK, seen: isSeen(booking.id) })

  const shouldHighlight = useStatusHighlight(booking.id, booking.status)

  useEffect(() => { if (!motionOK) markSeen(booking.id) }, [motionOK, booking.id, markSeen])

  const masterTz = booking.master?.timezone
  const { date, time } = formatDateTime(booking.startsAt, masterTz)
  const endTime = new Date(booking.endsAt).toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
    ...(masterTz ? { timeZone: masterTz } : {}),
  })
  const canCancel = userRole === 'CLIENT' && booking.canCancel
  const statusMeta = BOOKING_STATUS_META[booking.status]

  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div
      data-testid={`booking-card-${booking.id}`}
      role={onTap ? 'button' : undefined}
      tabIndex={onTap ? 0 : undefined} // eslint-disable-line jsx-a11y/no-noninteractive-tabindex
      onClick={onTap}
      onKeyDown={onTap ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onTap() } } : undefined}
      className={cn(
        'rounded-2xl border border-border-rest bg-card p-5 space-y-4',
        onTap && 'cursor-pointer transition-all duration-200 hover:shadow-[var(--shadow-elevated)]',
        motion.className,
        shouldHighlight && statusHighlight(motionOK),
      )}
      style={motion.style}
      onAnimationEnd={() => markSeen(booking.id)}
    >
      {/* ═══ HEADER: avatar + name + status ═══ */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          {userRole === 'CLIENT' && booking.master && (
            <Avatar data-testid="booking-card-avatar" className="h-11 w-11 shrink-0">
              {booking.master.avatarUrl && <AvatarImage src={booking.master.avatarUrl} alt={booking.masterName} />}
              <AvatarFallback className="bg-surface-tinted text-primary text-sm font-semibold">
                {initials(booking.masterName)}
              </AvatarFallback>
            </Avatar>
          )}
          {userRole === 'MASTER' && (
            <Avatar data-testid="booking-card-avatar" className="h-11 w-11 shrink-0">
              {booking.client?.avatarUrl && <AvatarImage src={booking.client.avatarUrl} alt={booking.client?.name ?? 'Клиент'} />}
              <AvatarFallback className="bg-surface-tinted text-primary text-sm font-semibold">
                {initials(booking.client?.name ?? 'К')}
              </AvatarFallback>
            </Avatar>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p data-testid="booking-card-master" className="font-display font-semibold text-foreground truncate">
                {userRole === 'CLIENT' ? booking.masterName : (booking.client?.name || 'Клиент')}
              </p>
              {userRole === 'MASTER' && booking.client?.riskLevel && booking.client.riskLevel !== 'NONE' && (
                <AlertTriangle
                  data-testid="client-warning-icon"
                  size={14}
                  className={cn('shrink-0', booking.client.riskLevel === 'HIGH' ? 'text-state-error' : 'text-accent')}
                />
              )}
            </div>
            <p data-testid="booking-card-service" className="text-[13px] text-text-secondary truncate">{booking.serviceTitle}</p>
            {userRole === 'MASTER' && booking.client?.signals && booking.client.signals.length > 0 && (
              <p data-testid="booking-card-signal" className="text-[11px] text-text-muted truncate">
                {booking.client.signals.includes('trusted_regular') && 'Постоянный клиент'}
                {booking.client.signals.includes('returning_client') && !booking.client.signals.includes('trusted_regular') && 'Уже был у вас'}
                {booking.client.signals.includes('frequent_no_show') && `${booking.client.recentNoShowCount} неявок`}
                {booking.client.signals.includes('frequent_late_cancel') && !booking.client.signals.includes('frequent_no_show') && `${booking.client.lateCancellationCount} поздних отмен`}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-col items-end gap-1.5 shrink-0">
          {locked && (
            <span role="status" className="text-[11px] text-text-muted animate-pulse">
              Синхронизация
            </span>
          )}
          <span data-testid="booking-card-status" className={cn('inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium', statusMeta.colorClass)}>
            {statusMeta.label}
          </span>
          {booking.status === 'CANCELLED' && booking.lateCancellation && (
            <span className="rounded-full bg-state-error/10 px-2 py-0.5 text-[11px] font-medium text-state-error">
              Поздняя отмена
            </span>
          )}
          {isPaymentsEnabled() && booking.paymentStatus && PAYMENT_STATUS_META[booking.paymentStatus] && (
            <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-medium', {
              'bg-surface-gold text-text-gold': PAYMENT_STATUS_META[booking.paymentStatus]!.variant === 'secondary',
              'bg-state-success/10 text-state-success': PAYMENT_STATUS_META[booking.paymentStatus]!.variant === 'default',
              'bg-state-error/10 text-state-error': PAYMENT_STATUS_META[booking.paymentStatus]!.variant === 'destructive',
              'bg-surface-tinted text-text-muted': PAYMENT_STATUS_META[booking.paymentStatus]!.variant === 'outline',
            })}>
              {PAYMENT_STATUS_META[booking.paymentStatus]!.label}
            </span>
          )}
          {(booking.unreadChatCount ?? 0) > 0 && (
            <span data-testid="chat-unread-dot" className="flex items-center gap-1 text-[11px] text-primary">
              <MessageCircle size={12} />
              <span>{booking.unreadChatCount}</span>
            </span>
          )}
        </div>
      </div>

      {/* ═══ DATE / TIME ═══ */}
      <div className="flex items-center gap-5 text-[13px]">
        <span className="flex items-center gap-1.5 font-medium text-foreground">
          <CalendarDays size={14} className="text-text-muted" />
          {date}
        </span>
        <span className="flex items-center gap-1.5 font-medium text-foreground">
          <Clock size={14} className="text-text-muted" />
          {time}–{endTime}
        </span>
      </div>

      {/* ═══ SERVICE PRICE + DURATION ═══ */}
      {booking.service && booking.service.price > 0 && (
        <div className="flex items-center gap-3 text-[13px]">
          <span className="font-semibold text-foreground">{booking.service.price.toLocaleString('ru-RU')} ₽</span>
          {booking.service.durationMinutes > 0 && (
            <span className="text-text-muted">{formatDuration(booking.service.durationMinutes)}</span>
          )}
        </div>
      )}

      {/* ═══ CANCELLATION INFO ═══ */}
      {/* Offline Settlement Mode: the message carries deposit / free-deadline
          language that is meaningless without payments — gate it on the flag. */}
      {isPaymentsEnabled() && booking.cancellation?.message && (booking.status === 'PENDING' || booking.status === 'CONFIRMED') && (
        <p data-testid="booking-card-cancel-info" className="text-[12px] text-text-muted">
          {booking.cancellation.message}
        </p>
      )}

      {/* ═══ ACTIONS ═══ */}
      {/* HIGH-fix: route cancel through a confirmation dialog that surfaces the
          cancellation policy — no more one-tap irreversible cancel. The policy
          message is shown in the dialog regardless of the card's payments gate. */}
      {canCancel && (
        <>
          <button
            data-testid="booking-card-cancel-btn"
            className="w-full rounded-full border border-state-error/20 py-2.5 text-[13px] font-medium text-state-error transition-colors hover:bg-state-error/5"
            onClick={(e) => { e.stopPropagation(); setCancelConfirmOpen(true) }}
            disabled={locked || cancel.isPending}
          >
            {getAction(booking.id) === 'cancel'
              ? <span className="flex items-center justify-center gap-1.5"><Loader2 className="size-4 animate-spin" />Отменяем…</span>
              : 'Отменить запись'}
          </button>
          <ConfirmDestructiveDialog
            open={cancelConfirmOpen}
            onOpenChange={setCancelConfirmOpen}
            title="Отменить запись?"
            description={booking.cancellation?.message ?? 'Это действие нельзя отменить.'}
            confirmLabel="Да, отменить"
            pendingLabel="Отменяем…"
            cancelLabel="Назад"
            pending={cancel.isPending}
            onConfirm={() => cancel.mutate(
              { id: booking.id },
              // No un-cancel endpoint → success toast only (no UNDO action).
              { onSuccess: () => { toast.success('Запись отменена'); setCancelConfirmOpen(false) } },
            )}
            testId="booking-card-cancel"
          />
        </>
      )}

      {isPaymentsEnabled() && userRole === 'CLIENT' &&
        booking.paymentStatus === 'PENDING' &&
        booking.depositConfirmationUrl && (
          <button
            className="w-full rounded-full bg-primary py-2.5 text-[13px] font-bold text-white transition-all duration-200 hover:bg-primary/90 hover:scale-[1.02] active:scale-[0.98]"
            disabled={payState === 'redirecting'}
            onClick={(e) => { e.stopPropagation(); redirectToPayment(booking) }}
          >
            {payState === 'redirecting' ? 'Перенаправляем...' : 'Оплатить'}
          </button>
        )}

      {userRole === 'CLIENT' && booking.canReview && (
        <>
          <button
            ref={reviewBtnRef}
            className="w-full rounded-full border border-border-interactive py-2.5 text-[13px] font-medium text-text-secondary transition-colors hover:border-border-focus hover:bg-surface-tinted"
            onClick={(e) => { e.stopPropagation(); setReviewOpen(true) }}
          >
            Оставить отзыв
          </button>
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

      {/* ═══ RECEIPT ═══ */}
      {isPaymentsEnabled() && booking.receipt && (
        <div data-testid="booking-card-receipt" className="flex items-center gap-2 rounded-xl bg-surface-tinted px-3 py-2.5 text-[12px] text-text-secondary">
          <CreditCard size={13} className="shrink-0 text-text-muted" />
          <span className="font-medium">{booking.receipt.total.toLocaleString('ru-RU')} ₽</span>
          {booking.receipt.cardLast4 && (
            <span className="text-text-muted">· {booking.receipt.cardType ?? 'Карта'} •••• {booking.receipt.cardLast4}</span>
          )}
        </div>
      )}

      {/* ═══ REVIEW ═══ */}
      {userRole === 'CLIENT' && booking.review && (
        <div data-testid="booking-card-review" className="flex items-center gap-2 text-[12px] text-text-secondary">
          <div className="flex items-center gap-0.5">
            {[1, 2, 3, 4, 5].map((s) => (
              <Star key={s} size={11} className={cn(s <= booking.review!.rating ? 'fill-accent text-accent' : 'text-border-rest')} />
            ))}
          </div>
          <span>Ваш отзыв</span>
          {booking.review.masterReply && <span className="text-primary">· есть ответ</span>}
        </div>
      )}
    </div>
  )
}

/* ── Skeleton ─────────────────────────────────────────────────────── */

export function BookingCardSkeleton() {
  return (
    <div className="rounded-2xl border border-border-rest bg-card p-5 space-y-4">
      <div className="flex justify-between">
        <div className="flex gap-3">
          <div className="h-11 w-11 rounded-full motion-shimmer shrink-0" />
          <div className="space-y-2">
            <div className="h-4 w-32 rounded-full motion-shimmer" />
            <div className="h-3 w-24 rounded-full motion-shimmer" />
          </div>
        </div>
        <div className="h-6 w-20 rounded-full motion-shimmer" />
      </div>
      <div className="flex gap-5">
        <div className="h-4 w-28 rounded-full motion-shimmer" />
        <div className="h-4 w-20 rounded-full motion-shimmer" />
      </div>
      <div className="flex gap-3">
        <div className="h-3.5 w-16 rounded-full motion-shimmer" />
        <div className="h-3.5 w-12 rounded-full motion-shimmer" />
      </div>
    </div>
  )
}
