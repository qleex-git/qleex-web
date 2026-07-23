'use client'

import { showTipsUi } from '@/lib/payment-visibility'
import { useState, useRef, useCallback, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import { CopyPlus } from 'lucide-react'
import dynamic from 'next/dynamic'

const ReviewForm = dynamic(
  () => import('@/components/shared/ReviewForm').then(m => ({ default: m.ReviewForm })),
  { ssr: false, loading: () => <div className="space-y-3 py-2">
    <div className="h-5 w-24 bg-surface-tinted rounded animate-pulse" />
    <div className="h-24 w-full bg-surface-tinted rounded-xl animate-pulse" />
    <div className="h-10 w-full bg-surface-tinted rounded-xl animate-pulse" />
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
const RebookAtCheckout = dynamic(
  () => import('@/components/shared/RebookAtCheckout').then(m => ({ default: m.RebookAtCheckout })),
  { ssr: false }
)

import { RequestReviewButton } from '@/components/master/RequestReviewButton'
import { Textarea } from '@/components/ui/textarea'
import { useCancelBooking, useConfirmBooking, useCompleteBooking, useNoShow, useArriveBooking } from '@/hooks/useBookings'
import { useFavoriteIds, useToggleFavorite } from '@/hooks/useFavorites'
import { track } from '@/lib/analytics'
import { toast } from 'sonner'
import { usePayment } from '@/hooks/usePayment'
import { bookingsApi } from '@/lib/api'
import { useUpdateBookingNote } from '@/hooks/useClientCrm'
import type { Booking } from '@/types/api'

import {
  BookingInfoSection,
  BookingStatusSection,
  BookingActionsSection,
  BookingReviewSection,
  BookingReceiptSection,
  BookingAssignmentSection,
  BookingResourceSection,
  resolveStatusModel,
  resolvePaymentModel,
  resolveActionsModel,
} from '@/components/shared/booking-detail'

interface BookingDetailSheetProps {
  booking: Booking | null
  open: boolean
  onOpenChange: (open: boolean) => void
  userRole?: 'CLIENT' | 'MASTER'
  isSalonOwner?: boolean
  // When opened from the review-request CTA (deep link `?open=<id>&review=1`),
  // auto-open the review form so the client lands directly on it (one tap).
  autoOpenReview?: boolean
  // T0.6 «Дублировать запись» — master-only: re-book the same client + service at a new time (opens
  // the walk-in sheet pre-filled). Provided only by the master calendar; absent → button hidden.
  onDuplicate?: () => void
}

export function BookingDetailSheet({ booking, open, onOpenChange, userRole = 'CLIENT', isSalonOwner = false, autoOpenReview = false, onDuplicate }: BookingDetailSheetProps) {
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
  const [rebookOpen, setRebookOpen] = useState(false)
  const [calLoading, setCalLoading] = useState(false)
  const reviewBtnRef = useRef<HTMLButtonElement>(null)
  const { data: favoriteIds } = useFavoriteIds()
  const toggleFavorite = useToggleFavorite()

  // Auto-open the review form for the review-request deep link. Once per open
  // cycle; no-op if the booking can't be reviewed (already reviewed / not
  // COMPLETED) so a stale link never opens an empty form.
  const autoReviewDoneRef = useRef(false)
  useEffect(() => {
    // Reset transient per-open-cycle state when the sheet closes — otherwise a rebook nudge left
    // open by an outer-sheet close would resurface for the next (different) booking.
    if (!open) { autoReviewDoneRef.current = false; setRebookOpen(false); return }
    if (autoOpenReview && booking?.canReview && !autoReviewDoneRef.current) {
      autoReviewDoneRef.current = true
      setReviewOpen(true)
    }
  }, [open, autoOpenReview, booking?.canReview])

  if (!booking) return null

  const statusModel = resolveStatusModel(booking)
  const paymentModel = resolvePaymentModel(booking, userRole)
  const actionsModel = resolveActionsModel(booking, userRole)
  const isMutating = arrive.isPending || confirm.isPending || complete.isPending || noShow.isPending || cancel.isPending

  // ── Mutation handlers ───────────────────────────────────────────────────

  function handleArrive() {
    arrive.mutate(booking!.id, { onSuccess: () => onOpenChange(false) })
  }
  function handleCancel() {
    cancel.mutate({ id: booking!.id }, { onSuccess: () => onOpenChange(false) })
  }
  function handleConfirm() {
    confirm.mutate(booking!.id, { onSuccess: () => onOpenChange(false) })
  }
  function handleComplete() {
    complete.mutate(booking!.id, {
      onSuccess: () => {
        // Master-side: nudge an immediate rebook (keep the sheet mounted so the prompt stacks
        // over it). Clients just close. Falls back to close when there's no client to rebook.
        if (userRole === 'MASTER' && booking?.client) setRebookOpen(true)
        else onOpenChange(false)
      },
    })
  }
  function handleNoShow() {
    noShow.mutate(booking!.id, { onSuccess: () => onOpenChange(false) })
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

  // ── Render ──────────────────────────────────────────────────────────────

  return (
    <>
      <ResponsiveSheet
        open={open}
        onOpenChange={onOpenChange}
        title="Запись"
        context="booking-detail"
      >
        <div className="space-y-4 py-2">
          <BookingInfoSection booking={booking} userRole={userRole} />

          {userRole === 'MASTER' && isSalonOwner && (
            <BookingAssignmentSection
              bookingId={booking.id}
              currentSalonMasterId={booking.salonMasterId ?? null}
              currentSalonMasterName={booking.salonMasterName ?? null}
            />
          )}

          {userRole === 'MASTER' && isSalonOwner && (
            <BookingResourceSection
              bookingId={booking.id}
              currentSalonResourceId={booking.salonResourceId ?? null}
              currentSalonResourceName={booking.salonResourceName ?? null}
            />
          )}

          <BookingStatusSection
            booking={booking}
            statusModel={statusModel}
            paymentModel={paymentModel}
            calLoading={calLoading}
            payState={payState}
            onDownloadCalendar={downloadCalendar}
            onPayment={() => redirectToPayment(booking)}
          />

          {booking.receipt && <BookingReceiptSection booking={booking} />}

          {userRole === 'CLIENT' && booking.review && <BookingReviewSection booking={booking} />}

          {/* Master note autosave. key=booking.id forces a fresh instance per booking so switching
              bookings (without closing the sheet) never shows another booking's note text. */}
          {userRole === 'MASTER' && <MasterNoteField key={booking.id} bookingId={booking.id} initialValue={booking.masterNote ?? ''} />}

          {/* Master growth action — ask the client for a review on a completed visit. */}
          {userRole === 'MASTER' && (
            <RequestReviewButton bookingId={booking.id} status={booking.status} hasReview={booking.hasReview} />
          )}

          {/* T0.6 — duplicate this booking: rebook the same client + service at a new time (walk-in pre-filled). */}
          {userRole === 'MASTER' && onDuplicate && (
            <button
              type="button"
              onClick={onDuplicate}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-border-rest py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-tinted"
            >
              <CopyPlus size={15} /> Дублировать запись
            </button>
          )}

          <BookingActionsSection
            actionsModel={actionsModel}
            userRole={userRole}
            isMutating={isMutating}
            mutations={{ cancel, confirm, complete, noShow, arrive }}
            onCancel={handleCancel}
            onConfirm={handleConfirm}
            onComplete={handleComplete}
            onNoShow={handleNoShow}
            onArrive={handleArrive}
            onReschedule={() => {
              setRescheduleOpen(true)
              track('reschedule_opened', { bookingId: booking.id, masterId: booking.masterId })
            }}
            onReview={() => setReviewOpen(true)}
            onTip={() => setTipOpen(true)}
            onRebook={() => {
              onOpenChange(false)
              const mid = booking.master?.id ?? booking.masterId
              const sid = booking.service?.id
              const url = sid ? `/masters/${mid}?serviceId=${sid}&source=rebook` : `/masters/${mid}`
              router.push(url)
            }}
            onChat={() => {
              setChatOpen(true)
              track('chat_opened_from_detail', { bookingId: booking.id })
            }}
            onClientCard={() => setClientCardOpen(true)}
            onHelp={() => {
              onOpenChange(false)
              router.push(`/tickets/new?bookingId=${booking.id}&subject=${encodeURIComponent(booking.serviceTitle)}&source=BOOKING_DETAIL`)
            }}
          />
        </div>
      </ResponsiveSheet>

      {/* Sub-sheets */}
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
                if (showTipsUi() && booking.canTip) {
                  setTipOpen(true)
                } else {
                  onOpenChange(false)
                }
              }}
            />
          </div>
        </ResponsiveSheet>
      )}

      {showTipsUi() && booking.canTip && (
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

      {booking.canReschedule && (
        <ResponsiveSheet
          open={rescheduleOpen}
          onOpenChange={setRescheduleOpen}
          title="Перенос записи"
          context="reschedule"
        >
          <RescheduleSheet
            booking={booking}
            masterTimezone={booking.master?.timezone ?? 'Europe/Moscow'}
            onSuccess={() => {
              setRescheduleOpen(false)
              onOpenChange(false)
              toast.success('Запись перенесена!')
            }}
          />
        </ResponsiveSheet>
      )}

      {userRole === 'MASTER' && booking.client && (
        <ClientCardSheet
          clientId={booking.clientId}
          open={clientCardOpen}
          onOpenChange={setClientCardOpen}
        />
      )}

      {userRole === 'MASTER' && booking.client && (
        <RebookAtCheckout
          booking={booking}
          open={rebookOpen}
          onClose={() => { setRebookOpen(false); onOpenChange(false) }}
        />
      )}

      {booking.chatAvailable && (
        <ChatSheet
          bookingId={booking.id}
          title={booking.masterName}
          fallbackWritable={booking.chatWritable}
          fallbackWritableUntil={booking.chatWritableUntil}
          open={chatOpen}
          onOpenChange={setChatOpen}
        />
      )}
    </>
  )
}

// ── Private sub-component ─────────────────────────────────────────────────

function MasterNoteField({ bookingId, initialValue }: { bookingId: string; initialValue: string }) {
  const [value, setValue] = useState(initialValue)
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const updateNote = useUpdateBookingNote()
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  // Single-flight drain loop: `latestRef` always holds the newest text; `flush` persists it and
  // keeps going while newer text arrives mid-request — so the last keystrokes are never dropped,
  // and there's only ever one in-flight PUT (last-write-wins, ordered).
  const latestRef = useRef<string | null>(null)
  const runningRef = useRef(false)

  const flush = useCallback(async () => {
    if (runningRef.current) return
    runningRef.current = true
    try {
      while (latestRef.current != null) {
        const text = latestRef.current
        latestRef.current = null
        setSaveState('saving')
        try {
          await updateNote.mutateAsync({ bookingId, note: text || null })
          setSaveState('saved')
          setTimeout(() => setSaveState('idle'), 2000)
        } catch {
          setSaveState('error')
        }
      }
    } finally {
      runningRef.current = false
    }
  }, [bookingId, updateNote])

  const save = useCallback((text: string) => { latestRef.current = text; void flush() }, [flush])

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
      {/* eslint-disable-next-line jsx-a11y/label-has-for */}
      <label htmlFor="booking-master-note" className="text-xs font-medium text-text-muted">Заметка к записи</label>
      <Textarea
        id="booking-master-note"
        aria-label="Заметка к записи"
        data-testid="master-note-input"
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
      <p className="text-2xs text-text-muted text-right">
        {saveState === 'saving' && 'Сохранение...'}
        {saveState === 'saved' && 'Сохранено'}
        {saveState === 'error' && 'Ошибка сохранения'}
      </p>
    </div>
  )
}
