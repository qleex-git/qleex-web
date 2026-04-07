import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import axios from 'axios'
import { bookingsApi } from '@/lib/api'
import { useBookingLock, applyPendingPatches } from '@/hooks/useBookingLock'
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
    onError: () => toast.error('Не удалось создать запись'),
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
      const prev = qc.getQueryData<Booking[]>(BOOKINGS_KEY)
      lock(id, 'cancel', { status: 'CANCELLED' })
      qc.setQueryData<Booking[]>(BOOKINGS_KEY, (old) => applyPendingPatches(old ?? []))
      track('booking_optimistic_applied', { actionId, action: 'cancel', bookingId: id })
      return { prev, actionId, startTime }
    },
    onError: (err, { id }, ctx) => {
      if (ctx?.prev) qc.setQueryData(BOOKINGS_KEY, ctx.prev)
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
      const prev = qc.getQueryData<Booking[]>(BOOKINGS_KEY)
      lock(id, 'confirm', { status: 'CONFIRMED' })
      qc.setQueryData<Booking[]>(BOOKINGS_KEY, (old) => applyPendingPatches(old ?? []))
      track('booking_optimistic_applied', { actionId, action: 'confirm', bookingId: id })
      return { prev, actionId, startTime }
    },
    onError: (err, id, ctx) => {
      if (ctx?.prev) qc.setQueryData(BOOKINGS_KEY, ctx.prev)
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
      const prev = qc.getQueryData<Booking[]>(BOOKINGS_KEY)
      lock(id, 'arrive', { status: 'CLIENT_ARRIVED' })
      qc.setQueryData<Booking[]>(BOOKINGS_KEY, (old) => applyPendingPatches(old ?? []))
      track('booking_optimistic_applied', {
        actionId, action: 'arrive', bookingId: id,
        role: 'master', from_status: 'CONFIRMED', to_status: 'CLIENT_ARRIVED',
      })
      return { prev, actionId, startTime }
    },
    onError: (err, id, ctx) => {
      if (ctx?.prev) qc.setQueryData(BOOKINGS_KEY, ctx.prev)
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
      const prev = qc.getQueryData<Booking[]>(BOOKINGS_KEY)
      lock(id, 'complete', { status: 'COMPLETED' })
      qc.setQueryData<Booking[]>(BOOKINGS_KEY, (old) => applyPendingPatches(old ?? []))
      track('booking_optimistic_applied', { actionId, action: 'complete', bookingId: id })
      return { prev, actionId, startTime }
    },
    onError: (err, id, ctx) => {
      if (ctx?.prev) qc.setQueryData(BOOKINGS_KEY, ctx.prev)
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
      const prev = qc.getQueryData<Booking[]>(BOOKINGS_KEY)
      lock(id, 'noShow', { status: 'NO_SHOW' })
      qc.setQueryData<Booking[]>(BOOKINGS_KEY, (old) => applyPendingPatches(old ?? []))
      track('booking_optimistic_applied', { actionId, action: 'noShow', bookingId: id })
      return { prev, actionId, startTime }
    },
    onError: (err, id, ctx) => {
      if (ctx?.prev) qc.setQueryData(BOOKINGS_KEY, ctx.prev)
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
  return useMutation({
    mutationFn: ({ bookingId, startsAt }: { bookingId: string; startsAt: string }) =>
      bookingsApi.reschedule(bookingId, { startsAt }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: BOOKINGS_KEY })
      qc.invalidateQueries({ queryKey: CALENDAR_KEY })
      qc.invalidateQueries({ queryKey: ['salonCalendar'] })
      qc.invalidateQueries({ queryKey: [...UNREAD_KEY] })
      hapticSuccess()
    },
  })
}
