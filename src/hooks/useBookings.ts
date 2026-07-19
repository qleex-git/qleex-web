import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import axios from 'axios'
import { bookingsApi } from '@/lib/api'
import { extractErrorCode } from '@/lib/api-error'
import {
  useBookingLock,
  applyPendingPatchesToAllBookingQueries,
  snapshotAllBookingQueries,
  restoreAllBookingQueries,
} from '@/hooks/useBookingLock'
import { hapticSuccess } from '@/lib/haptics'
import { CALENDAR_KEY } from '@/hooks/useCalendarBookings'
import { track } from '@/lib/analytics'
import { toast } from 'sonner'
import { UNREAD_KEY } from '@/hooks/useNotifications'
import type { Booking } from '@/types/api'

export const BOOKINGS_KEY = ['bookings'] as const

function isConflictError(err: unknown): boolean {
  return axios.isAxiosError(err) && err.response?.status === 409
}

export function useBookings(enabledOrStatus?: boolean | string, maybeEnabled?: boolean) {
  const status = typeof enabledOrStatus === 'string' ? enabledOrStatus : undefined
  const enabled = typeof enabledOrStatus === 'boolean' ? enabledOrStatus : (maybeEnabled ?? true)

  return useQuery({
    queryKey: status ? [...BOOKINGS_KEY, { status }] : [...BOOKINGS_KEY],
    queryFn: () => bookingsApi.list(status).then((r) => r.data.data ?? []),
    enabled,
    // Poll while the tab is focused so the master's «ждут подтверждения» badge + dashboard
    // strip (which derive from this shared cache) stay near-real-time — they replaced
    // useUnreadCount, which polled every 60s, so a booking arriving while the master sits on
    // the dashboard now shows up without a manual refresh. refetchIntervalInBackground
    // defaults to false, so nothing polls while the tab is hidden.
    refetchInterval: 60_000,
  })
}

export function useCreateBooking() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: bookingsApi.create,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: BOOKINGS_KEY })
      qc.invalidateQueries({ queryKey: CALENDAR_KEY })
      qc.invalidateQueries({ queryKey: ['salonCalendar'] })
      toast.success('Запись создана!')
    },
    // EMAIL_REQUIRED_FOR_BOOKING is handled by useBookingFlow, which opens the
    // EmailAddDialog with the right reason copy. Toasting "Не удалось создать
    // запись" alongside the dialog would say the same thing twice and undermine
    // trust in the flow — suppress the toast on that errorCode only.
    onError: (err) => {
      // Wave 6 part 4 — `extractErrorCode` reads the code from either
      // ApiError (envelope guard ON) or AxiosError (legacy path), so
      // this branch keeps working regardless of the feature-flag state.
      if (extractErrorCode(err) === 'EMAIL_REQUIRED_FOR_BOOKING') {
        return
      }
      toast.error('Не удалось создать запись')
    },
  })
}

export function useCancelBooking() {
  const qc = useQueryClient()
  const { lock, unlock } = useBookingLock()

  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
      bookingsApi.cancel(id, reason),
    onMutate: async ({ id }) => {
      const actionId = crypto.randomUUID()
      const startTime = performance.now()
      await qc.cancelQueries({ queryKey: BOOKINGS_KEY })
      const prev = snapshotAllBookingQueries(qc)
      lock(id, 'cancel', { status: 'CANCELLED' })
      applyPendingPatchesToAllBookingQueries(qc)
      track('booking_optimistic_applied', { actionId, action: 'cancel', bookingId: id })
      return { prev, actionId, startTime }
    },
    onError: (err, { id }, ctx) => {
      if (ctx?.prev) restoreAllBookingQueries(qc, ctx.prev)
      unlock(id)
      track('booking_optimistic_rollback', {
        actionId: ctx?.actionId, action: 'cancel', bookingId: id,
        statusCode: axios.isAxiosError(err) ? err.response?.status : undefined,
        latency_ms: ctx?.startTime ? Math.round(performance.now() - ctx.startTime) : undefined,
      })
      toast.error(
        isConflictError(err)
          ? 'Запись уже отменена или изменена'
          : 'Не удалось отменить. Проверьте соединение.'
      )
    },
    onSettled: (_, __, { id }, ctx) => {
      unlock(id)
      if (ctx?.actionId) {
        track('booking_action_success', {
          actionId: ctx.actionId, action: 'cancel', bookingId: id,
          optimistic_visible_ms: ctx.startTime ? Math.round(performance.now() - ctx.startTime) : undefined,
        })
      }
      qc.invalidateQueries({ queryKey: BOOKINGS_KEY })
      qc.invalidateQueries({ queryKey: CALENDAR_KEY })
      qc.invalidateQueries({ queryKey: [...UNREAD_KEY] })
    },
  })
}

export function useConfirmBooking() {
  const qc = useQueryClient()
  const { lock, unlock } = useBookingLock()

  return useMutation({
    mutationFn: (id: string) => bookingsApi.confirm(id),
    onMutate: async (id) => {
      const actionId = crypto.randomUUID()
      const startTime = performance.now()
      await qc.cancelQueries({ queryKey: BOOKINGS_KEY })
      const prev = snapshotAllBookingQueries(qc)
      lock(id, 'confirm', { status: 'CONFIRMED' })
      applyPendingPatchesToAllBookingQueries(qc)
      track('booking_optimistic_applied', { actionId, action: 'confirm', bookingId: id })
      return { prev, actionId, startTime }
    },
    onError: (err, id, ctx) => {
      if (ctx?.prev) restoreAllBookingQueries(qc, ctx.prev)
      unlock(id)
      track('booking_optimistic_rollback', {
        actionId: ctx?.actionId, action: 'confirm', bookingId: id,
        statusCode: axios.isAxiosError(err) ? err.response?.status : undefined,
        latency_ms: ctx?.startTime ? Math.round(performance.now() - ctx.startTime) : undefined,
      })
      toast.error(
        isConflictError(err)
          ? 'Запись уже подтверждена или отменена'
          : 'Ошибка подтверждения'
      )
    },
    onSuccess: () => hapticSuccess(),
    onSettled: (_, __, id, ctx) => {
      unlock(id)
      if (ctx?.actionId) {
        track('booking_action_success', {
          actionId: ctx.actionId, action: 'confirm', bookingId: id,
          optimistic_visible_ms: ctx.startTime ? Math.round(performance.now() - ctx.startTime) : undefined,
        })
      }
      qc.invalidateQueries({ queryKey: BOOKINGS_KEY })
      qc.invalidateQueries({ queryKey: CALENDAR_KEY })
      qc.invalidateQueries({ queryKey: [...UNREAD_KEY] })
    },
  })
}

export function useArriveBooking() {
  const qc = useQueryClient()
  const { lock, unlock } = useBookingLock()

  return useMutation({
    mutationFn: (id: string) => bookingsApi.arrive(id),
    onMutate: async (id) => {
      const actionId = crypto.randomUUID()
      const startTime = performance.now()
      await qc.cancelQueries({ queryKey: BOOKINGS_KEY })
      const prev = snapshotAllBookingQueries(qc)
      lock(id, 'arrive', { status: 'CLIENT_ARRIVED' })
      applyPendingPatchesToAllBookingQueries(qc)
      track('booking_optimistic_applied', {
        actionId, action: 'arrive', bookingId: id,
        role: 'master', from_status: 'CONFIRMED', to_status: 'CLIENT_ARRIVED',
      })
      return { prev, actionId, startTime }
    },
    onError: (err, id, ctx) => {
      if (ctx?.prev) restoreAllBookingQueries(qc, ctx.prev)
      unlock(id)
      track('booking_optimistic_rollback', {
        actionId: ctx?.actionId, action: 'arrive', bookingId: id,
        statusCode: axios.isAxiosError(err) ? err.response?.status : undefined,
        latency_ms: ctx?.startTime ? Math.round(performance.now() - ctx.startTime) : undefined,
      })
      toast.error(
        isConflictError(err)
          ? 'Статус записи уже изменён'
          : 'Ошибка',
      )
    },
    onSuccess: () => hapticSuccess(),
    onSettled: (_, __, id, ctx) => {
      unlock(id)
      if (ctx?.actionId) {
        track('booking_action_success', {
          actionId: ctx.actionId, action: 'arrive', bookingId: id,
          optimistic_visible_ms: ctx.startTime ? Math.round(performance.now() - ctx.startTime) : undefined,
        })
      }
      qc.invalidateQueries({ queryKey: BOOKINGS_KEY })
      qc.invalidateQueries({ queryKey: CALENDAR_KEY })
      qc.invalidateQueries({ queryKey: [...UNREAD_KEY] })
    },
  })
}

export function useCompleteBooking() {
  const qc = useQueryClient()
  const { lock, unlock } = useBookingLock()

  return useMutation({
    mutationFn: (id: string) => bookingsApi.complete(id),
    onMutate: async (id) => {
      const actionId = crypto.randomUUID()
      const startTime = performance.now()
      await qc.cancelQueries({ queryKey: BOOKINGS_KEY })
      const prev = snapshotAllBookingQueries(qc)
      lock(id, 'complete', { status: 'COMPLETED' })
      applyPendingPatchesToAllBookingQueries(qc)
      track('booking_optimistic_applied', { actionId, action: 'complete', bookingId: id })
      return { prev, actionId, startTime }
    },
    onError: (err, id, ctx) => {
      if (ctx?.prev) restoreAllBookingQueries(qc, ctx.prev)
      unlock(id)
      track('booking_optimistic_rollback', {
        actionId: ctx?.actionId, action: 'complete', bookingId: id,
        statusCode: axios.isAxiosError(err) ? err.response?.status : undefined,
        latency_ms: ctx?.startTime ? Math.round(performance.now() - ctx.startTime) : undefined,
      })
      toast.error(
        isConflictError(err)
          ? 'Запись уже завершена или отменена'
          : 'Ошибка'
      )
    },
    onSuccess: () => hapticSuccess(),
    onSettled: (_, __, id, ctx) => {
      unlock(id)
      if (ctx?.actionId) {
        track('booking_action_success', {
          actionId: ctx.actionId, action: 'complete', bookingId: id,
          optimistic_visible_ms: ctx.startTime ? Math.round(performance.now() - ctx.startTime) : undefined,
        })
      }
      qc.invalidateQueries({ queryKey: BOOKINGS_KEY })
      qc.invalidateQueries({ queryKey: CALENDAR_KEY })
      qc.invalidateQueries({ queryKey: [...UNREAD_KEY] })
    },
  })
}

export function useNoShow() {
  const qc = useQueryClient()
  const { lock, unlock } = useBookingLock()

  return useMutation({
    mutationFn: (id: string) => bookingsApi.noShow(id),
    onMutate: async (id) => {
      const actionId = crypto.randomUUID()
      const startTime = performance.now()
      await qc.cancelQueries({ queryKey: BOOKINGS_KEY })
      const prev = snapshotAllBookingQueries(qc)
      lock(id, 'noShow', { status: 'NO_SHOW' })
      applyPendingPatchesToAllBookingQueries(qc)
      track('booking_optimistic_applied', { actionId, action: 'noShow', bookingId: id })
      return { prev, actionId, startTime }
    },
    onError: (err, id, ctx) => {
      if (ctx?.prev) restoreAllBookingQueries(qc, ctx.prev)
      unlock(id)
      track('booking_optimistic_rollback', {
        actionId: ctx?.actionId, action: 'noShow', bookingId: id,
        statusCode: axios.isAxiosError(err) ? err.response?.status : undefined,
        latency_ms: ctx?.startTime ? Math.round(performance.now() - ctx.startTime) : undefined,
      })
      toast.error(
        isConflictError(err)
          ? 'Статус записи уже изменён'
          : 'Ошибка'
      )
    },
    onSettled: (_, __, id, ctx) => {
      unlock(id)
      if (ctx?.actionId) {
        track('booking_action_success', {
          actionId: ctx.actionId, action: 'noShow', bookingId: id,
          optimistic_visible_ms: ctx.startTime ? Math.round(performance.now() - ctx.startTime) : undefined,
        })
      }
      qc.invalidateQueries({ queryKey: BOOKINGS_KEY })
      qc.invalidateQueries({ queryKey: CALENDAR_KEY })
      qc.invalidateQueries({ queryKey: [...UNREAD_KEY] })
    },
  })
}

export function useRescheduleBooking() {
  const qc = useQueryClient()
  const { lock, unlock } = useBookingLock()
  return useMutation({
    mutationFn: ({ bookingId, startsAt }: { bookingId: string; startsAt: string }) =>
      bookingsApi.reschedule(bookingId, { startsAt }),
    // Optimistic move: the block follows to the new time instantly instead of
    // snapping back until the full-week refetch lands (the documented C2 bug).
    // Covers ['bookings'] (via the lock-patch mechanism) AND ['calendarBookings']
    // (the solo-master grid). The salon calendar uses a different nested shape
    // and stays invalidation-driven. Duration is preserved (end = start + dur).
    // onError rolls back ONLY (no toast) — both call sites supply their own
    // error toast via mutate({onError}); a hook toast would double up.
    onMutate: async ({ bookingId, startsAt }) => {
      await qc.cancelQueries({ queryKey: BOOKINGS_KEY })
      await qc.cancelQueries({ queryKey: CALENDAR_KEY })

      const newStart = new Date(startsAt)
      const findDurationMs = (): number | null => {
        for (const queryKey of [CALENDAR_KEY, BOOKINGS_KEY]) {
          for (const [, data] of qc.getQueriesData<Booking[]>({ queryKey })) {
            const b = Array.isArray(data) ? data.find((x) => x.id === bookingId) : undefined
            if (b) return new Date(b.endsAt).getTime() - new Date(b.startsAt).getTime()
          }
        }
        return null
      }
      const durMs = findDurationMs()
      const patch: Partial<Booking> = {
        startsAt: newStart.toISOString(),
        ...(durMs != null ? { endsAt: new Date(newStart.getTime() + durMs).toISOString() } : {}),
      }

      // Snapshot BEFORE any mutation (consistent with cancel/confirm/etc., and so
      // onError restores the true pre-patch state).
      const bookingsSnapshot = snapshotAllBookingQueries(qc)
      const calSnapshot = qc.getQueriesData<Booking[]>({ queryKey: CALENDAR_KEY })

      // ['bookings'] — reuse the lock/patch path (survives refetch while in-flight).
      lock(bookingId, 'reschedule', patch)
      applyPendingPatchesToAllBookingQueries(qc)

      // ['calendarBookings'] — patch in place, ONLY when the duration is known
      // (else endsAt stays stale and the block could render inverted). Same-week
      // is exact; a cross-week move leaves the row in the old week briefly (views
      // filter by absolute date) until onSettled reconciles both weeks.
      if (durMs != null) {
        for (const [key, data] of calSnapshot) {
          if (!Array.isArray(data) || !data.some((b) => b.id === bookingId)) continue
          qc.setQueryData<Booking[]>(key, data.map((b) => (b.id === bookingId ? { ...b, ...patch } : b)))
        }
      }

      return { bookingId, bookingsSnapshot, calSnapshot }
    },
    onError: (_err, _vars, ctx) => {
      if (!ctx) return
      restoreAllBookingQueries(qc, ctx.bookingsSnapshot)
      for (const [key, data] of ctx.calSnapshot) qc.setQueryData(key, data)
      unlock(ctx.bookingId)
    },
    onSuccess: () => { hapticSuccess() },
    onSettled: (_data, _err, _vars, ctx) => {
      if (ctx) unlock(ctx.bookingId)
      qc.invalidateQueries({ queryKey: BOOKINGS_KEY })
      qc.invalidateQueries({ queryKey: CALENDAR_KEY })
      qc.invalidateQueries({ queryKey: ['salonCalendar'] })
      qc.invalidateQueries({ queryKey: [...UNREAD_KEY] })
    },
  })
}

// NOTE: the solo-calendar drag-move lives in `useDeferredMove` (B2) — it needs
// apply-at-drop + commit-after-undo-window as separate steps, which a single
// useMutation cannot express without double-snapshotting. It reuses the same
// useBookingLock pendingPatch + duration-preserving patch as useRescheduleBooking.
