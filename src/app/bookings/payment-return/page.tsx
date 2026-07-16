'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { CheckCircle2, XCircle, Clock, AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { bookingsApi } from '@/lib/api'
import { usePayment, isAllowedPaymentUrl } from '@/hooks/usePayment'
import { isPaymentsEnabled } from '@/lib/payments-enabled'
import { track } from '@/lib/analytics'

const POLLING_TIMEOUT_MS = 30_000
const FAST_INTERVAL_MS = 2_000    // 0–10s
const SLOW_INTERVAL_MS = 4_000    // 10–30s
const FAST_THRESHOLD_MS = 10_000

export default function PaymentReturnPage() {
  const router = useRouter()
  const { state, initPolling, handlePollingResult, handleTimeout } = usePayment()
  const bookingIdRef = useRef<string | null>(null)
  // Mirrored in state so it can scope the React Query cache key (a ref can't be
  // read during render) — prevents a second payment in the same tab from reading
  // the first booking's cached status.
  const [bookingId, setBookingId] = useState<string | null>(null)
  const paymentTrackedRef = useRef(false)
  const [retryClicked, setRetryClicked] = useState(false)
  const pollingStartRef = useRef<number>(0)
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Ref-mirror handleTimeout so the setTimeout callback always invokes the latest
  // closure. Under React Strict Mode or Fast Refresh the original reference can
  // become stale — the timeout would then call into a prior mount's setState.
  const handleTimeoutRef = useRef(handleTimeout)
  useEffect(() => {
    handleTimeoutRef.current = handleTimeout
  })

  // Payments-disabled guard: with the flag off no depositConfirmationUrl is ever
  // produced, so this route is unreachable organically. A stray/direct link would
  // otherwise sit on an empty polling/idle screen — redirect back to «Мои записи».
  useEffect(() => {
    if (!isPaymentsEnabled()) router.replace('/bookings')
  }, [router])

  useEffect(() => {
    const id = initPolling()
    if (!id) return // state stays 'idle' → show fallback
    // Use ref to avoid triggering an extra setState inside useEffect;
    // initPolling() already sets state='polling', which causes the re-render
    // that enables the query below.
    bookingIdRef.current = id
    // eslint-disable-next-line react-hooks/set-state-in-effect -- once-on-mount seed of the query-key id
    setBookingId(id)
    pollingStartRef.current = Date.now()
    timeoutRef.current = setTimeout(() => handleTimeoutRef.current(), POLLING_TIMEOUT_MS)
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps -- intentionally runs once on mount

  const { data } = useQuery({
    // Key on the bookingId (populated before the query is enabled) so a second
    // payment in the same tab can't read the first booking's cached CAPTURED
    // status and fire a false success for the new booking.
    queryKey: ['booking-payment', bookingId],
    queryFn: () => bookingsApi.getById(bookingIdRef.current!),
    enabled: state === 'polling', // initPolling() sets state='polling' only when bookingId is valid
    staleTime: 0,
    retry: false, // stop immediately on 404/403 — avoids hammering API on error
    refetchInterval: (query) => {
      const status = query.state.data?.data?.data?.paymentStatus
      if (['CAPTURED', 'AUTHORIZED', 'FAILED', 'CANCELED'].includes(status ?? '')) return false
      const elapsed = Date.now() - pollingStartRef.current
      const base = elapsed < FAST_THRESHOLD_MS ? FAST_INTERVAL_MS : SLOW_INTERVAL_MS
      const buf = new Uint32Array(1)
      crypto.getRandomValues(buf)
      return base + (buf[0]! / 0xffffffff) * 500 // jitter ±500ms to avoid thundering herd
    },
  })

  const paymentStatus = data?.data?.data?.paymentStatus

  useEffect(() => {
    if (!paymentStatus) return
    if (['CAPTURED', 'AUTHORIZED', 'FAILED', 'CANCELED'].includes(paymentStatus)) {
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
      if (!paymentTrackedRef.current) {
        paymentTrackedRef.current = true
        if (['CAPTURED', 'AUTHORIZED'].includes(paymentStatus)) {
          track('payment_completed', { bookingId: bookingIdRef.current, status: paymentStatus })
        } else {
          track('payment_failed', { bookingId: bookingIdRef.current, errorType: paymentStatus })
        }
      }
      handlePollingResult(paymentStatus)
    }
  }, [paymentStatus]) // eslint-disable-line react-hooks/exhaustive-deps

  // Retry URL: shown if allowed by allowlist; button is disabled after first click
  const retryUrl = data?.data?.data?.depositConfirmationUrl
  const canRetry = !!retryUrl && isAllowedPaymentUrl(retryUrl)

  const goToBookings = () => router.push('/bookings')

  // Render nothing while the payments-disabled redirect above is in flight.
  if (!isPaymentsEnabled()) return null

  // No pendingPayment in sessionStorage (expired, different browser, or direct navigation)
  if (state === 'idle') {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60dvh] px-4 text-center gap-4">
        <AlertCircle size={48} className="text-text-muted" />
        <h1 className="text-xl font-semibold">Не удалось определить платёж</h1>
        <p className="text-text-muted text-sm">Проверьте статус в разделе «Мои записи»</p>
        <Button className="rounded-2xl" onClick={goToBookings}>Мои записи</Button>
      </div>
    )
  }

  if (state === 'polling') {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60dvh] px-4 text-center gap-4">
        <Clock size={48} className="text-text-muted animate-pulse" />
        <h1 className="text-xl font-semibold">Проверяем оплату...</h1>
        <p className="text-text-muted text-sm">Это займёт несколько секунд</p>
      </div>
    )
  }

  if (state === 'success') {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60dvh] px-4 text-center gap-4">
        <CheckCircle2 size={48} className="text-state-success" />
        <h1 className="text-xl font-semibold">Оплата прошла!</h1>
        <p className="text-text-muted text-sm">Запись подтверждена</p>
        <Button className="rounded-2xl" onClick={goToBookings}>Мои записи</Button>
      </div>
    )
  }

  if (state === 'failed') {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60dvh] px-4 text-center gap-4">
        <XCircle size={48} className="text-state-error" />
        <h1 className="text-xl font-semibold">Ошибка оплаты</h1>
        <p className="text-text-muted text-sm">Платёж не прошёл</p>
        <div className="flex flex-col gap-2 w-full max-w-xs">
          {canRetry && (
            <Button
              className="rounded-2xl"
              disabled={retryClicked}
              onClick={() => {
                setRetryClicked(true)
                window.location.href = retryUrl!
              }}
            >
              Попробовать снова
            </Button>
          )}
          <Button variant="outline" className="rounded-2xl" onClick={goToBookings}>
            Мои записи
          </Button>
        </div>
      </div>
    )
  }

  // timeout
  return (
    <div className="flex flex-col items-center justify-center min-h-[60dvh] px-4 text-center gap-4">
      <AlertCircle size={48} className="text-text-muted" />
      <h1 className="text-xl font-semibold">Не удалось проверить</h1>
      <p className="text-text-muted text-sm">Проверьте статус в разделе «Мои записи»</p>
      <Button className="rounded-2xl" onClick={goToBookings}>Мои записи</Button>
    </div>
  )
}
