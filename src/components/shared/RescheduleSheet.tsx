'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { useMasterSlots } from '@/hooks/useMasters'
import { useRescheduleBooking } from '@/hooks/useBookings'
import { usePayment } from '@/hooks/usePayment'
import { track } from '@/lib/analytics'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { isPaymentsEnabled } from '@/lib/payments-enabled'
import { Loader2, AlertCircle, Sparkles } from 'lucide-react'
import axios from 'axios'
import { useRescheduleSuggestions } from '@/hooks/useRescheduleSuggestions'
import { useToday } from '@/hooks/useToday'
import type { Booking } from '@/types/api'

type Step = 'date' | 'slot' | 'confirm'

interface RescheduleSheetProps {
  booking: Booking
  masterTimezone: string
  onSuccess: () => void
}

// F15 — `todayISO(now)` takes a Date param. Caller threads `useToday()`
// so SSR / first-client-render emit the same min-date and midnight
// rollover updates the bound automatically.
function todayISO(now: Date | null): string | undefined {
  if (now == null) return undefined
  return now.toISOString().split('T')[0]
}

function formatSlotTime(iso: string) {
  return new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', weekday: 'short' })
}

function isSameSlot(a: string, b: string) {
  return new Date(a).getTime() === new Date(b).getTime()
}

function isSameDate(dateStr: string, isoTime: string) {
  const d = new Date(isoTime)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}` === dateStr
}

export function RescheduleSheet({ booking, onSuccess }: RescheduleSheetProps) {
  const [step, setStep] = useState<Step>('date')
  const [date, setDate] = useState('')
  const [slot, setSlot] = useState<string | null>(null)
  const [conflictMessage, setConflictMessage] = useState<string | null>(null)

  const reschedule = useRescheduleBooking()
  const { redirectToPayment } = usePayment()
  const { data: suggestions = [] } = useRescheduleSuggestions(booking.id)
  const today = useToday()

  const { data: slots, isLoading: slotsLoading } = useMasterSlots(
    booking.masterId,
    date,
    booking.serviceId,
  )

  const isCurrentDate = !!date && isSameDate(date, booking.startsAt)

  function handleDateNext() {
    if (!date) return
    setSlot(null)
    setConflictMessage(null)
    setStep('slot')
    track('reschedule_date_selected', { date })
  }

  function handleSuggestionSelect(startsAt: string) {
    setSlot(startsAt)
    setConflictMessage(null)
    setStep('confirm')
    track('reschedule_suggestion_selected', { startsAt, bookingId: booking.id })
  }

  function handleSlotSelect(startsAt: string) {
    setSlot(startsAt)
    setConflictMessage(null)
    setStep('confirm')
    track('reschedule_slot_selected', { startsAt })
  }

  function handleConfirm() {
    if (!slot) return
    track('reschedule_confirmed', {
      bookingId: booking.id,
      masterId: booking.masterId,
      oldStartsAt: booking.startsAt,
      newStartsAt: slot,
    })
    reschedule.mutate(
      { bookingId: booking.id, startsAt: slot },
      {
        onSuccess: (res) => {
          const result = res.data.data
          track('reschedule_success', {
            bookingId: booking.id,
            refunded: result?.refundExpected,
            paymentAction: result?.paymentAction,
          })
          if (result?.newBooking?.depositConfirmationUrl) {
            redirectToPayment(result.newBooking)
          } else {
            onSuccess()
          }
        },
        onError: (err) => {
          if (axios.isAxiosError(err) && err.response?.status === 409) {
            setStep('slot')
            setSlot(null)
            setConflictMessage('Это время уже занято. Выберите другое.')
            track('reschedule_conflict', { bookingId: booking.id, startsAt: slot })
          } else {
            toast.error('Не удалось перенести запись')
          }
        },
      },
    )
  }

  return (
    <div className="space-y-4 py-2">
      {step === 'date' && (
        <>
          <div className="rounded-lg bg-surface-tinted px-3 py-2 text-xs text-text-muted">
            Текущая запись сохранена до подтверждения нового времени
          </div>

          {suggestions.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-sm font-medium">
                <Sparkles size={14} className="text-primary" />
                <span>Рекомендуемые слоты</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {suggestions.slice(0, 6).map((s) => (
                  <button
                    key={s.startsAt}
                    onClick={() => handleSuggestionSelect(s.startsAt)}
                    className={cn(
                      'rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors',
                      'bg-primary/5 border-primary/20 hover:bg-primary/10',
                    )}
                  >
                    <span className="block">{formatDate(s.startsAt)}</span>
                    <span className="block text-primary">{formatSlotTime(s.startsAt)}</span>
                  </button>
                ))}
              </div>
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-surface-base px-2 text-text-muted">или выберите дату</span>
                </div>
              </div>
            </div>
          )}

          <input
            aria-label="Дата переноса"
            data-testid="reschedule-date-input"
            type="date"
            min={todayISO(today)}
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full rounded-xl border px-3 py-2 text-sm bg-surface-base"
          />
          <Button
            data-testid="reschedule-date-next"
            className="w-full rounded-xl"
            disabled={!date}
            onClick={handleDateNext}
          >
            Выбрать время
          </Button>
        </>
      )}

      {step === 'slot' && (
        <>
          <p className="text-sm font-medium">{date && formatDate(date + 'T00:00:00')}</p>

          {conflictMessage && (
            <div data-testid="reschedule-conflict-banner" className="flex items-center gap-2 rounded-lg bg-state-error/10 px-3 py-2 text-sm text-state-error">
              <AlertCircle size={16} />
              {conflictMessage}
            </div>
          )}

          {slotsLoading && (
            <div className="flex justify-center py-8">
              <Loader2 className="size-6 animate-spin text-text-muted" />
            </div>
          )}

          {!slotsLoading && slots && slots.length === 0 && (
            <div className="text-center py-8 space-y-3">
              <p className="text-sm text-text-muted">Нет свободных слотов</p>
              <Button
                variant="outline"
                className="rounded-xl"
                onClick={() => setStep('date')}
              >
                Выбрать другую дату
              </Button>
            </div>
          )}

          {!slotsLoading && slots && slots.length > 0 && (
            <div className="grid grid-cols-3 gap-2">
              {slots.map((s) => {
                const isCurrent = isCurrentDate && isSameSlot(s.startsAt, booking.startsAt)
                return (
                  <Button
                    key={s.startsAt}
                    variant="outline"
                    size="sm"
                    className={cn(
                      'rounded-xl',
                      isCurrent && 'opacity-50 cursor-not-allowed',
                    )}
                    disabled={isCurrent}
                    onClick={() => handleSlotSelect(s.startsAt)}
                  >
                    <span>{formatSlotTime(s.startsAt)}</span>
                    {isCurrent && (
                      <span className="block text-[10px] text-text-muted">Текущая</span>
                    )}
                  </Button>
                )
              })}
            </div>
          )}
        </>
      )}

      {step === 'confirm' && slot && (
        <>
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-text-muted">Было:</span>
              <span className="line-through text-text-muted">
                {formatDate(booking.startsAt)} {formatSlotTime(booking.startsAt)}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-text-muted">Стало:</span>
              <span className="font-semibold">
                {formatDate(slot)} {formatSlotTime(slot)}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-text-muted">Услуга:</span>
              <span>{booking.serviceTitle} — {booking.service.price} ₽</span>
            </div>
          </div>

          {/* Offline Settlement Mode: every branch here talks about a deposit
              (refund / forfeit / not-required). Without payments there is no
              deposit, so the whole block only confuses — gate it on the flag. */}
          {isPaymentsEnabled() && (
            <div data-testid="reschedule-payment-info" className="rounded-lg bg-surface-tinted px-3 py-2 text-xs text-text-muted space-y-1">
              {booking.reschedule?.canRescheduleFree ? (
                <>
                  <p>Депозит за текущую запись будет возвращён</p>
                  <p>Возврат обычно занимает 1–3 рабочих дня</p>
                </>
              ) : booking.reschedule?.message ? (
                <>
                  <p>Депозит за текущую запись не возвращается (поздний перенос)</p>
                  <p>Потребуется оплата нового депозита</p>
                </>
              ) : (
                <p>Депозит не требуется</p>
              )}
            </div>
          )}

          <p className="text-xs text-text-muted text-center">
            Текущая запись отменится только после успешного переноса
          </p>

          <Button
            data-testid="reschedule-confirm-btn"
            className="w-full rounded-xl"
            disabled={!slot || reschedule.isPending}
            onClick={handleConfirm}
          >
            {reschedule.isPending
              ? <><Loader2 className="size-4 animate-spin mr-1.5" />Переносим...</>
              : 'Перенести запись'}
          </Button>
        </>
      )}
    </div>
  )
}
