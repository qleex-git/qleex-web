'use client'

import { useState, useRef, useCallback, useEffect } from 'react'
import { useRouter } from 'next/navigation'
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
const TipSheet = dynamic(
  () => import('@/components/shared/TipSheet').then(m => ({ default: m.TipSheet })),
  { ssr: false }
)
const RescheduleSheet = dynamic(
  () => import('@/components/shared/RescheduleSheet').then(m => ({ default: m.RescheduleSheet })),
  { ssr: false }
)
const ClientCardSheet = dynamic(
  () => import('@/components/master/ClientCardSheet').then(m => ({ default: m.ClientCardSheet })),
  { ssr: false }
)
const ChatSheet = dynamic(
  () => import('@/components/shared/ChatSheet').then(m => ({ default: m.ChatSheet })),
  { ssr: false }
)
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useCancelBooking, useConfirmBooking, useCompleteBooking, useNoShow, useArriveBooking } from '@/hooks/useBookings'
import { BOOKING_STATUS_META, PAYMENT_STATUS_META, getMasterActions, ACTIVE_STATUSES } from '@/features/bookings/statusMeta'
import { getPaymentBreakdown, getPaymentBreakdownLabel, getPaymentModeLabel } from '@/features/bookings/paymentBreakdown'
import { useFavoriteIds, useToggleFavorite } from '@/hooks/useFavorites'
import { track } from '@/lib/analytics'
import { toast } from 'sonner'
import { usePayment } from '@/hooks/usePayment'
import { AlertTriangle, CalendarDays, CalendarPlus, Clock, MapPin, MessageCircle, Shield, Star, Loader2 } from 'lucide-react'
import { bookingsApi } from '@/lib/api'
import { cn } from '@/lib/utils'
import { SEGMENT_META } from '@/lib/crm'
import { useUpdateBookingNote } from '@/hooks/useClientCrm'
import type { Booking, ClientSegment } from '@/types/api'

const BADGE_CONFIG: Record<string, { icon: typeof Shield; label: string; className: string }> = {
  experienced: { icon: Shield, label: 'Опытный', className: 'bg-blue-500/10 text-blue-600 border-blue-500/20' },
  top_rated: { icon: Star, label: 'Топ рейтинг', className: 'bg-amber-500/10 text-amber-600 border-amber-500/20' },
}


function initials(name: string) {
  return name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()
}

function pluralize(n: number, one: string, few: string, many: string) {
  const abs = Math.abs(n) % 100
  const last = abs % 10
  if (abs > 10 && abs < 20) return many
  if (last > 1 && last < 5) return few
  if (last === 1) return one
  return many
}

function formatDateTime(iso: string) {
  const d = new Date(iso)
  return {
    date: d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', weekday: 'short' }),
    time: d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
  }
}

interface BookingDetailSheetProps {
  booking: Booking | null
  open: boolean
  onOpenChange: (open: boolean) => void
  role?: 'CLIENT' | 'MASTER'
}

export function BookingDetailSheet({ booking, open, onOpenChange, role = 'CLIENT' }: BookingDetailSheetProps) {
  const router = useRouter()
  const cancel = useCancelBooking()
  const confirm = useConfirmBooking()
  const complete = useCompleteBooking()
  const noShow = useNoShow()
  const arrive = useArriveBooking()
  const { state: payState, redirectToPayment } = usePayment()
  const [reviewOpen, setReviewOpen] = useState(false)
  const [tipOpen, setTipOpen] = useState(false)
  const [rescheduleOpen, setRescheduleOpen] = useState(false)
  const [clientCardOpen, setClientCardOpen] = useState(false)
  const [chatOpen, setChatOpen] = useState(false)
  const [calLoading, setCalLoading] = useState(false)
  const reviewBtnRef = useRef<HTMLButtonElement>(null)
  const { data: favoriteIds } = useFavoriteIds()
  const toggleFavorite = useToggleFavorite()

  if (!booking) return null

  const { date, time } = formatDateTime(booking.startsAt)
  const endTime = new Date(booking.endsAt).toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
  })

  const isActive = ACTIVE_STATUSES.includes(booking.status)
  const bookingPromo = (booking as Record<string, unknown>).promo as { code: string; discountRubles: number; promoCodeId: string } | undefined
  const actions = getMasterActions(booking.status)
  const isMutating = arrive.isPending || confirm.isPending || complete.isPending || noShow.isPending || cancel.isPending

  function handleArrive() {
    arrive.mutate(booking!.id, {
      onSuccess: () => onOpenChange(false),
    })
  }

  function handleCancel() {
    cancel.mutate({ id: booking!.id }, {
      onSuccess: () => onOpenChange(false),
    })
  }

  function handleConfirm() {
    confirm.mutate(booking!.id, {
      onSuccess: () => onOpenChange(false),
    })
  }

  function handleComplete() {
    complete.mutate(booking!.id, {
      onSuccess: () => onOpenChange(false),
    })
  }

  function handleNoShow() {
    noShow.mutate(booking!.id, {
      onSuccess: () => onOpenChange(false),
    })
  }

  async function downloadCalendar() {
    setCalLoading(true)
    try {
      const res = await bookingsApi.getCalendar(booking!.id)
      const disposition = (res.headers?.['content-disposition'] as string) ?? ''
      const match = disposition.match(/filename="(.+)"/)
      const filename = match?.[1] ?? `booking-${booking!.bookingNumber ?? booking!.id}.ics`
      const blob = new Blob([res.data], { type: 'text/calendar' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      a.click()
      URL.revokeObjectURL(url)
    } catch {
      toast.error('Ошибка загрузки')
    } finally {
      setCalLoading(false)
    }
  }

  return (
    <>
      <ResponsiveSheet
        open={open}
        onOpenChange={onOpenChange}
        title="Запись"
        context="booking-detail"
      >
        <div className="space-y-4 py-2">
          {/* Master section */}
          {role === 'CLIENT' && booking.master && (
            <div data-testid="detail-master-section" className="flex items-center gap-3">
              <Avatar className="h-12 w-12 shrink-0">
                <AvatarImage src={booking.master.avatarUrl} alt={booking.masterName} />
                <AvatarFallback className="bg-primary/10 text-primary font-semibold">
                  {initials(booking.masterName)}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <p data-testid="detail-master-name" className="font-semibold truncate">{booking.masterName}</p>
                  {booking.master.badges?.map((badge) => {
                    const cfg = BADGE_CONFIG[badge]
                    if (!cfg) return null
                    const Icon = cfg.icon
                    return (
                      <Badge key={badge} className={cn('rounded-md text-[10px] px-1.5 py-0 font-semibold flex items-center gap-0.5', cfg.className)}>
                        <Icon size={10} />
                        {cfg.label}
                      </Badge>
                    )
                  })}
                </div>
                {booking.master.city && (
                  <p data-testid="detail-master-city" className="flex items-center gap-1 text-sm text-muted-foreground">
                    <MapPin size={12} /> {booking.master.city}
                  </p>
                )}
              </div>
            </div>
          )}

          {role === 'MASTER' && (
            <div data-testid="detail-client-section" className="space-y-2">
              <div className="flex items-start justify-between">
                <div>
                  <p data-testid="detail-client-name" className="font-semibold">
                    {booking.client?.name || 'Клиент'}
                  </p>
                  {!booking.client?.name && (
                    <p className="text-xs text-muted-foreground">ID {booking.clientId.slice(0, 6)}</p>
                  )}
                </div>
                {booking.client?.riskLevel && booking.client.riskLevel !== 'NONE' && (
                  <Badge
                    data-testid="risk-level"
                    variant={booking.client.riskLevel === 'HIGH' ? 'destructive' : 'secondary'}
                    className={cn('text-xs', booking.client.riskLevel === 'MEDIUM' && 'bg-amber-500/10 text-amber-600 border-amber-500/20')}
                  >
                    {booking.client.riskLevel === 'HIGH' ? 'Высокий риск' : 'Есть замечания'}
                  </Badge>
                )}
              </div>

              {booking.client && booking.client.completedBookings > 0 && (
                <p data-testid="detail-client-local" className="text-sm text-muted-foreground">
                  У вас: {booking.client.completedBookings} {pluralize(booking.client.completedBookings, 'визит', 'визита', 'визитов')}
                </p>
              )}

              {booking.client?.signals?.includes('trusted_regular') && (
                <Badge data-testid="signal-trusted" className="text-xs bg-green-500/10 text-green-600 border-green-500/20">
                  Постоянный клиент
                </Badge>
              )}
              {booking.client?.signals?.includes('returning_client') && !booking.client.signals.includes('trusted_regular') && (
                <Badge data-testid="signal-returning" className="text-xs bg-blue-500/10 text-blue-600 border-blue-500/20">
                  Уже был у вас
                </Badge>
              )}

              {booking.client && (booking.client.recentNoShowCount > 0 || booking.client.lateCancellationCount > 0) && (
                <div data-testid="detail-client-global" className="text-xs text-muted-foreground rounded-lg bg-muted/50 px-3 py-2 space-y-0.5">
                  <p className="font-medium">На платформе:</p>
                  {booking.client.recentNoShowCount > 0 && (
                    <p data-testid="stat-no-show">{booking.client.recentNoShowCount} {pluralize(booking.client.recentNoShowCount, 'неявка', 'неявки', 'неявок')} за год</p>
                  )}
                  {booking.client.lateCancellationCount > 0 && (
                    <p data-testid="stat-late-cancel">{booking.client.lateCancellationCount} {pluralize(booking.client.lateCancellationCount, 'поздняя отмена', 'поздние отмены', 'поздних отмен')} за 90 дней</p>
                  )}
                </div>
              )}

              {booking.client?.actionHint && (
                <p data-testid="detail-action-hint" className="text-xs text-amber-600 font-medium">
                  {booking.client.actionHint}
                </p>
              )}

              {/* CRM Summary */}
              {booking.client?.alert && (
                <div data-testid="crm-alert" className="flex items-start gap-2 rounded-lg bg-amber-500/10 border border-amber-500/20 px-3 py-2">
                  <AlertTriangle size={14} className="text-amber-600 mt-0.5 shrink-0" />
                  <p className="text-xs text-amber-700 dark:text-amber-400">{booking.client.alert}</p>
                </div>
              )}

              {(booking.client?.segment || (booking.client?.tags && booking.client.tags.length > 0)) && (
                <div data-testid="crm-badges" className="flex flex-wrap gap-1">
                  {booking.client?.segment && SEGMENT_META[booking.client.segment as ClientSegment] && (
                    <Badge data-testid="crm-segment" className={cn('text-[10px] px-1.5 py-0 rounded-md', SEGMENT_META[booking.client.segment as ClientSegment].className)}>
                      {SEGMENT_META[booking.client.segment as ClientSegment].label}
                    </Badge>
                  )}
                  {booking.client?.tags?.map((tag) => (
                    <Badge
                      key={tag.id}
                      data-testid="crm-tag"
                      className="text-[10px] px-1.5 py-0 rounded-md"
                      style={tag.color ? { backgroundColor: `${tag.color}20`, color: tag.color, borderColor: `${tag.color}40` } : undefined}
                    >
                      {tag.name}
                    </Badge>
                  ))}
                </div>
              )}

              {booking.client?.internalRating != null && (
                <div data-testid="crm-rating" className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star key={s} size={14} className={cn(s <= booking.client!.internalRating! ? 'text-amber-400 fill-amber-400' : 'text-muted-foreground/30')} />
                  ))}
                </div>
              )}

              {booking.client?.lastVisitNotes && (
                <details data-testid="crm-last-notes" className="text-xs">
                  <summary className="text-muted-foreground cursor-pointer">Прошлый визит</summary>
                  <p className="mt-1 text-muted-foreground italic">&laquo;{booking.client.lastVisitNotes}&raquo;</p>
                </details>
              )}
            </div>
          )}

          {/* Service section */}
          <div data-testid="detail-service-section" className="rounded-xl border p-3 space-y-2">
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
                {date}
              </span>
              <span className="flex items-center gap-1.5">
                <Clock size={14} />
                {time}–{endTime}
              </span>
            </div>
            {booking.service && (
              <p className="text-xs text-muted-foreground">
                {booking.service.durationMinutes} мин
              </p>
            )}
          </div>

          {/* Master note autosave */}
          {role === 'MASTER' && <MasterNoteField bookingId={booking.id} initialValue={booking.masterNote ?? ''} />}

          {/* Booking number */}
          {booking.bookingNumber && (
            <p data-testid="detail-booking-number" className="text-xs text-muted-foreground font-mono">Запись {booking.bookingNumber}</p>
          )}

          {/* Status section */}
          <div data-testid="detail-status-section" className="space-y-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <Badge variant={BOOKING_STATUS_META[booking.status].variant} className="text-xs">
                {BOOKING_STATUS_META[booking.status].label}
              </Badge>
              {booking.paymentStatus && PAYMENT_STATUS_META[booking.paymentStatus] && (
                <Badge data-testid="detail-payment-status" variant={PAYMENT_STATUS_META[booking.paymentStatus]!.variant} className="text-xs">
                  {PAYMENT_STATUS_META[booking.paymentStatus]!.label}
                </Badge>
              )}
            </div>
            <p data-testid="detail-status-explain" className="text-sm text-muted-foreground">
              {BOOKING_STATUS_META[booking.status].explain}
            </p>
          </div>

          {/* Cancellation section */}
          {booking.cancellation?.message && isActive && (
            <p data-testid="detail-cancellation-info" className="text-xs text-muted-foreground rounded-lg bg-muted/50 px-3 py-2">
              {booking.cancellation.message}
            </p>
          )}

          {/* Late cancellation badge */}
          {booking.status === 'CANCELLED' && booking.lateCancellation && (
            <Badge variant="destructive" className="text-xs">
              Поздняя отмена
            </Badge>
          )}

          {/* Client request */}
          {booking.clientRequest && (
            <div data-testid="detail-client-request" className="rounded-lg bg-muted/50 px-3 py-2">
              <p className="text-xs font-medium text-muted-foreground mb-0.5">Пожелания клиента</p>
              <p className="text-sm">{booking.clientRequest}</p>
            </div>
          )}

          {/* Calendar download */}
          {booking.status !== 'CANCELLED' && (
            <button
              data-testid="detail-calendar-btn"
              onClick={downloadCalendar}
              disabled={calLoading}
              className="flex items-center justify-center gap-2 w-full rounded-xl border px-4 py-2.5 text-sm font-medium hover:bg-muted transition-colors disabled:opacity-50"
            >
              <CalendarPlus size={16} />
              {calLoading ? 'Загрузка...' : 'Добавить в календарь'}
            </button>
          )}

          {/* Payment */}
          {role === 'CLIENT' &&
            booking.paymentStatus === 'PENDING' &&
            booking.depositConfirmationUrl && (
              <Button
                data-testid="detail-pay-btn"
                className="w-full rounded-xl"
                disabled={payState === 'redirecting'}
                onClick={() => redirectToPayment(booking)}
              >
                {payState === 'redirecting' ? 'Перенаправляем...' : 'Оплатить'}
              </Button>
            )}

          {/* Promo discount */}
          {bookingPromo && (
            <p data-testid="detail-promo-discount" className="text-sm text-green-600 dark:text-green-400 text-center font-medium">
              Скидка {bookingPromo.discountRubles} ₽ · {bookingPromo.code}
            </p>
          )}

          {/* Payment info */}
          {booking.service && booking.service.price > 0 && (
            <>
              {booking.paymentMode && (
                <p data-testid="detail-payment-mode" className="text-xs text-muted-foreground text-center">
                  Способ оплаты: {getPaymentModeLabel(booking.paymentMode)}
                </p>
              )}
              <p data-testid="detail-payment-breakdown" className="text-xs text-muted-foreground text-center">
                {getPaymentBreakdownLabel(
                  getPaymentBreakdown(booking.service.price, booking.paymentMode),
                  bookingPromo?.discountRubles,
                )}
              </p>
            </>
          )}

          {/* Actions */}
          <div className="space-y-2 pt-1">
            {/* CLIENT actions */}
            {role === 'CLIENT' && booking.canCancel && (
              <Button
                data-testid="detail-cancel-btn"
                variant="outline"
                className="w-full rounded-xl text-destructive border-destructive/30 hover:bg-destructive/5"
                onClick={handleCancel}
                disabled={cancel.isPending}
              >
                {cancel.isPending
                  ? <><Loader2 className="size-4 animate-spin mr-1.5" />Отменяем...</>
                  : 'Отменить запись'}
              </Button>
            )}

            {role === 'CLIENT' && booking.canReschedule && (
              <Button
                data-testid="detail-reschedule-btn"
                variant="outline"
                className="w-full rounded-xl"
                onClick={() => {
                  setRescheduleOpen(true)
                  track('reschedule_opened', { bookingId: booking.id, masterId: booking.masterId })
                }}
              >
                Перенести запись
              </Button>
            )}

            {role === 'CLIENT' && isActive && !booking.canReschedule && booking.reschedule?.reasonBlockedMessage && (
              <p data-testid="reschedule-blocked-reason" className="text-xs text-muted-foreground text-center">
                {booking.reschedule.reasonBlockedMessage}
              </p>
            )}

            {booking.chatAvailable && (
              <Button
                data-testid="detail-chat-btn"
                variant="outline"
                className="w-full rounded-xl relative"
                onClick={() => {
                  setChatOpen(true)
                  track('chat_opened_from_detail', { bookingId: booking.id })
                }}
              >
                <MessageCircle className="size-4 mr-1.5" />
                Написать
                {(booking.unreadChatCount ?? 0) > 0 && (
                  <Badge variant="destructive" className="ml-2 rounded-full text-xs px-1.5 min-w-[20px]">
                    {booking.unreadChatCount}
                  </Badge>
                )}
              </Button>
            )}

            {role === 'CLIENT' && booking.canReview && (
              <Button
                ref={reviewBtnRef}
                data-testid="detail-review-btn"
                variant="outline"
                className="w-full rounded-xl"
                onClick={() => setReviewOpen(true)}
              >
                Оценить визит
              </Button>
            )}

            {role === 'CLIENT' && booking.canTip && (
              <Button
                data-testid="detail-tip-btn"
                variant="outline"
                className="w-full rounded-xl"
                onClick={() => setTipOpen(true)}
              >
                Оставить чаевые
              </Button>
            )}

            {role === 'CLIENT' && booking.hasTip && (
              <p data-testid="detail-tip-sent" className="text-xs text-green-600 text-center">
                Чаевые отправлены
              </p>
            )}

            {role === 'CLIENT' && booking.canBookAgain && (
              <Button
                data-testid="detail-rebook-btn"
                variant="outline"
                className="w-full rounded-xl"
                onClick={() => {
                  onOpenChange(false)
                  const mid = booking.master?.id ?? booking.masterId
                  const sid = booking.service?.id
                  const url = sid
                    ? `/masters/${mid}?serviceId=${sid}&source=rebook`
                    : `/masters/${mid}`
                  router.push(url)
                }}
              >
                Записаться снова
              </Button>
            )}

            {/* MASTER actions */}
            {role === 'MASTER' && actions.includes('confirm') && (
              <Button
                data-testid="detail-confirm-btn"
                className="w-full rounded-xl"
                onClick={handleConfirm}
                disabled={isMutating}
              >
                {confirm.isPending
                  ? <><Loader2 className="size-4 animate-spin mr-1.5" />Подтверждаем...</>
                  : 'Подтвердить'}
              </Button>
            )}

            {role === 'MASTER' && actions.includes('arrive') && (
              <Button
                data-testid="detail-arrive-btn"
                className="w-full rounded-xl"
                onClick={handleArrive}
                disabled={isMutating}
              >
                {arrive.isPending
                  ? <><Loader2 className="size-4 animate-spin mr-1.5" />Отмечаем...</>
                  : 'Клиент пришёл'}
              </Button>
            )}

            {role === 'MASTER' && actions.includes('complete') && (
              <Button
                data-testid="detail-complete-btn"
                className="w-full rounded-xl"
                onClick={handleComplete}
                disabled={isMutating}
              >
                {complete.isPending
                  ? <><Loader2 className="size-4 animate-spin mr-1.5" />Завершаем...</>
                  : 'Завершить визит'}
              </Button>
            )}

            {role === 'MASTER' && actions.includes('noShow') && (
              <Button
                data-testid="detail-noshow-btn"
                variant="outline"
                className="w-full rounded-xl"
                onClick={handleNoShow}
                disabled={isMutating}
              >
                {noShow.isPending
                  ? <><Loader2 className="size-4 animate-spin mr-1.5" />Отмечаем...</>
                  : 'Не пришёл'}
              </Button>
            )}

            {role === 'MASTER' && actions.includes('cancel') && (
              <Button
                data-testid="detail-master-cancel-btn"
                variant="outline"
                className="w-full rounded-xl text-destructive border-destructive/30 hover:bg-destructive/5"
                onClick={handleCancel}
                disabled={isMutating}
              >
                {cancel.isPending
                  ? <><Loader2 className="size-4 animate-spin mr-1.5" />Отменяем...</>
                  : 'Отменить запись'}
              </Button>
            )}

            {role === 'MASTER' && booking.client && (
              <Button
                data-testid="detail-client-card-btn"
                variant="ghost"
                className="w-full text-sm"
                onClick={() => setClientCardOpen(true)}
              >
                Карточка клиента &rarr;
              </Button>
            )}

            <Button
              data-testid="detail-help-btn"
              variant="ghost"
              className="w-full rounded-xl text-muted-foreground"
              onClick={() => {
                onOpenChange(false)
                router.push(
                  `/tickets/new?bookingId=${booking.id}&subject=${encodeURIComponent(booking.serviceTitle)}&source=BOOKING_DETAIL`
                )
              }}
            >
              Нужна помощь
            </Button>
          </div>
        </div>
      </ResponsiveSheet>

      {/* Review sub-sheet */}
      {booking.canReview && (
        <ResponsiveSheet
          open={reviewOpen}
          onOpenChange={setReviewOpen}
          title="Отзыв о визите"
          context="review-detail"
          triggerRef={reviewBtnRef}
        >
          <div className="py-4">
            <ReviewForm
              bookingId={booking.id}
              onSuccess={(rating?: number) => {
                setReviewOpen(false)
                const mid = booking.master?.id ?? booking.masterId
                const isFav = favoriteIds?.has(mid) ?? false
                if (!isFav && (rating ?? 0) >= 4) {
                  track('favorite_prompt_shown', { context: 'review_done' })
                  toast('Добавить мастера в избранное?', {
                    action: {
                      label: 'Добавить',
                      onClick: () => {
                        track('favorite_prompt_accepted', { context: 'review_done' })
                        toggleFavorite.mutate({ masterId: mid, isFavorite: false, source: 'review_done' })
                      },
                    },
                  })
                }
                if (booking.canTip) {
                  setTipOpen(true)
                } else {
                  onOpenChange(false)
                }
              }}
            />
          </div>
        </ResponsiveSheet>
      )}

      {/* Tip sub-sheet */}
      {booking.canTip && (
        <ResponsiveSheet
          open={tipOpen}
          onOpenChange={setTipOpen}
          title="Чаевые мастеру"
          context="tip-detail"
        >
          <TipSheet
            bookingId={booking.id}
            servicePrice={booking.service.price}
            maxTipAmount={Math.min(10000, booking.service.price)}
            onSuccess={() => { setTipOpen(false); onOpenChange(false) }}
            onSkip={() => { setTipOpen(false); onOpenChange(false) }}
          />
        </ResponsiveSheet>
      )}

      {/* Reschedule sub-sheet */}
      {booking.canReschedule && (
        <ResponsiveSheet
          open={rescheduleOpen}
          onOpenChange={setRescheduleOpen}
          title="Перенос записи"
          context="reschedule"
        >
          <RescheduleSheet
            booking={booking}
            masterTimezone="UTC"
            onSuccess={() => {
              setRescheduleOpen(false)
              onOpenChange(false)
              toast.success('Запись перенесена!')
            }}
          />
        </ResponsiveSheet>
      )}

      {role === 'MASTER' && booking.client && (
        <ClientCardSheet
          clientId={booking.clientId}
          open={clientCardOpen}
          onOpenChange={setClientCardOpen}
        />
      )}

      {booking.chatAvailable && (
        <ChatSheet
          booking={booking}
          open={chatOpen}
          onOpenChange={setChatOpen}
        />
      )}
    </>
  )
}

function MasterNoteField({ bookingId, initialValue }: { bookingId: string; initialValue: string }) {
  const [value, setValue] = useState(initialValue)
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const updateNote = useUpdateBookingNote()
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const savingRef = useRef(false)

  const save = useCallback((text: string) => {
    if (savingRef.current) return
    savingRef.current = true
    setSaveState('saving')
    updateNote.mutate({ bookingId, note: text || null }, {
      onSuccess: () => {
        setSaveState('saved')
        setTimeout(() => setSaveState('idle'), 2000)
      },
      onError: () => setSaveState('error'),
      onSettled: () => { savingRef.current = false },
    })
  }, [bookingId, updateNote])

  const debouncedSave = useCallback((text: string) => {
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => save(text), 1500)
  }, [save])

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [])

  return (
    <div data-testid="master-note" className="space-y-1">
      <label className="text-xs font-medium text-muted-foreground">Заметка к записи</label>
      <textarea
        data-testid="master-note-input"
        className="w-full rounded-lg border bg-transparent px-3 py-2 text-sm resize-none focus:outline-none focus:ring-1 focus:ring-ring"
        rows={2}
        maxLength={500}
        placeholder="Для себя — клиент не увидит"
        value={value}
        onChange={(e) => { setValue(e.target.value); debouncedSave(e.target.value) }}
        onBlur={() => {
          if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null }
          if (value !== initialValue) save(value)
        }}
      />
      <p className="text-[10px] text-muted-foreground text-right">
        {saveState === 'saving' && 'Сохранение...'}
        {saveState === 'saved' && 'Сохранено'}
        {saveState === 'error' && 'Ошибка сохранения'}
      </p>
    </div>
  )
}
