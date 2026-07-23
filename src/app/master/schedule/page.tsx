'use client'

import { useState, useCallback, useRef, useEffect, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { mastersApi, bookingsApi } from '@/lib/api'
import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Section } from '@/components/master/MasterForm'
import {
  SlotStepSelector,
  SLOT_STEP_DEFAULT,
  SLOT_TYPE_DEFAULT,
  isSlotStep,
  isSlotType,
  type SlotType,
} from '@/components/master/SlotStepSelector'
import type { UpdateSlotStepRequest, ScheduleType, SetScheduleConfigDto } from '@/types/api'
import { SegmentedControl, SegmentedControlItem } from '@/components/ui/segmented-control'
// Skeleton replaced with motion-shimmer
import { toast } from 'sonner'
import { handleMutationError } from '@/lib/handle-mutation-error'
import {
  useScheduleExceptions,
  useUpsertScheduleException,
  useDeleteScheduleException,
} from '@/hooks/useScheduleExceptions'
import { useSetVacation } from '@/hooks/useVacation'
import { useTimeBlocks, useDeleteTimeBlock } from '@/hooks/useTimeBlocks'
import { TimeBlockSheet } from '@/components/master/TimeBlockSheet'
// F21 — `ScheduleExceptionType` was previously imported for the `as` casts
// inline below; literals now narrow directly so the import is no longer
// needed.
import {
  DAYS, defaultSchedule, todayStr, addDays, applyHoursToSchedule, WEEKDAY_KEYS,
  addDayInterval, removeDayInterval, setDayIntervalTime, scheduleToSlots,
  bookingsOutsideSchedule, bookingsOnDate, bookingsOutsideWindow, formatAffectedBooking,
  formatDate,
  type Schedule, type ImpactBooking, type ExceptionEntry,
} from './schedule-utils'
import { useDeferredException } from './useDeferredException'
import { ScheduleWeeklyEditor } from './ScheduleWeeklyEditor'
import { CyclicScheduleEditor } from './CyclicScheduleEditor'
import { BufferSelector } from './BufferSelector'
import { MaxBookingsSelector } from './MaxBookingsSelector'
import { ExceptionCalendar } from './ExceptionCalendar'
import { VacationSection } from './VacationSection'
import { TimeBlocksSection } from './TimeBlocksSection'
import { RecurringBreaksSection } from './RecurringBreaksSection'
import { isRecurringBreaksEnabled } from '@/lib/features'

// Prefix of the synthetic id an optimistic exception row carries while its write
// is still inside the undo window. It is NOT a server id — anything starting
// with it must never be sent to DELETE /schedule-exceptions/{id}. Shared by the
// row factory (`optimisticEntry`) and the guard in `clearException` so the two
// can never drift apart.
const PENDING_ID_PREFIX = 'pending-'

export default function MasterSchedulePage() {
  const qc = useQueryClient()
  const [schedule, setSchedule] = useState<Schedule>(defaultSchedule())

  const { data: profile, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ['master', 'me'],
    queryFn: () => mastersApi.getMyProfile().then((r) => r.data.data),
    staleTime: 30_000,
  })

  // Dirty-tracking: once the master edits a row, stop re-hydrating from the
  // shared ['master','me'] query so a background refetch can't wipe unsaved
  // edits. When NOT dirty, an external change (schedule edited on another
  // device/tab) DOES re-sync — the old one-shot flag left the editor stale.
  const [scheduleDirty, setScheduleDirty] = useState(false)
  const serverScheduleKey = useMemo(() => JSON.stringify(profile?.schedule ?? null), [profile?.schedule])

  useEffect(() => {
    if (!profile?.schedule || scheduleDirty) return
    const next = defaultSchedule()
    // A weekday can carry SEVERAL rows (split day) — the server returns one row
    // per window. Collect them all, sort by start, first becomes the primary
    // pair and the rest become extra windows. (Overwriting per row, as this used
    // to do, silently showed only the last window of a split day.)
    const byDay = new Map<string, { startTime: string; endTime: string }[]>()
    for (const slot of profile.schedule) {
      const list = byDay.get(slot.dayOfWeek) ?? []
      list.push({ startTime: slot.startTime, endTime: slot.endTime })
      byDay.set(slot.dayOfWeek, list)
    }
    for (const [dayOfWeek, list] of byDay) {
      const sorted = list.slice().sort((a, b) => a.startTime.localeCompare(b.startTime))
      const [primary, ...extras] = sorted as [{ startTime: string; endTime: string }, ...typeof sorted]
      next[dayOfWeek] = {
        enabled: true,
        startTime: primary.startTime,
        endTime: primary.endTime,
        ...(extras.length > 0 ? { extraIntervals: extras } : {}),
      }
    }
    setSchedule(next)
    // Re-hydrate ONLY when the SERVER schedule content changes (keyed on the
    // serialized value to avoid a refetch-identity loop). `scheduleDirty` is read
    // in the guard above but deliberately NOT a dependency: including it made the
    // effect re-fire the instant dirty cleared on save — while the ['master','me']
    // refetch was still in flight — re-hydrating from the STALE pre-save profile
    // and snapping saved→old→saved for a frame. Firing only on the fresh
    // serverScheduleKey goes straight to the saved value with no flash.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serverScheduleKey])

  // Warn before losing unsaved schedule edits on tab-close / reload. (In-app
  // route changes aren't covered by beforeunload — acceptable stop-gap.)
  useEffect(() => {
    if (!scheduleDirty) return
    const handler = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [scheduleDirty])

  // ── Booking impact of a schedule change ──
  //
  // The weekly PUT auto-cancels every PENDING/CONFIRMED booking that no longer
  // fits (server-side, irreversibly). To say WHICH ones instead of «может
  // отменить», the page loads the same window the server scans: from now to
  // `maxAdvanceDays` ahead — the exact `rangeEnd` of
  // MasterScheduleCommandService.cancelBookingsOutsideNewSchedule. Anything
  // beyond that horizon cannot be booked in the first place, so the list is
  // complete for bookings (recurring SERIES are a separate entity — the dialog
  // says so rather than pretending they are counted).
  const impactHorizonDays = profile?.maxAdvanceDays ?? 30
  const impactRange = useMemo(() => {
    const from = new Date()
    const to = new Date(from.getTime() + impactHorizonDays * 24 * 3600_000)
    return { from: from.toISOString(), to: to.toISOString() }
  }, [impactHorizonDays])

  const { data: impactBookings, isSuccess: impactLoaded } = useQuery({
    queryKey: ['master', 'schedule-impact', impactRange.from.slice(0, 13), impactHorizonDays],
    queryFn: () => bookingsApi.calendarList(impactRange.from, impactRange.to).then((r) => r.data.data ?? []),
    enabled: !!profile,
    staleTime: 60_000,
  })

  // The master's OWN timezone — the one the server converts booking instants
  // with. Falling back to the device zone would quietly mis-bucket a booking
  // near midnight for a travelling master.
  const masterTz = profile?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone

  const impactList: ImpactBooking[] = useMemo(
    () =>
      (impactBookings ?? []).map((b) => ({
        id: b.id,
        startsAt: b.startsAt,
        endsAt: b.endsAt,
        status: b.status,
        clientName: b.client?.name ?? undefined,
        serviceTitle: b.serviceTitle ?? undefined,
      })),
    [impactBookings],
  )

  const saveImpact = useMemo(
    () =>
      impactLoaded
        ? {
            labels: bookingsOutsideSchedule(impactList, schedule, masterTz).map((b) =>
              formatAffectedBooking(b, masterTz),
            ),
            horizonDays: impactHorizonDays,
          }
        : undefined,
    [impactLoaded, impactList, schedule, masterTz, impactHorizonDays],
  )

  const save = useMutation({
    // One row per bookable window — a split day sends N rows for that weekday.
    // The endpoint is a full replace, so this list IS the schedule.
    mutationFn: () => {
      // Snapshot the impact BEFORE the PUT: after it lands, the same schedule
      // is the new normal and nothing looks "outside" any more.
      const cancelled = saveImpact?.labels.length ?? null
      return mastersApi.replaceSchedule(scheduleToSlots(schedule)).then((r) => ({ r, cancelled }))
    },
    onSuccess: ({ cancelled }) => {
      // Edits are now persisted → allow the effect to re-hydrate from the
      // freshly-invalidated server value (they match, so no visual jump).
      setScheduleDirty(false)
      qc.invalidateQueries({ queryKey: ['master', 'me'] })
      qc.invalidateQueries({ queryKey: ['master', 'schedule-impact'] })
      qc.invalidateQueries({ queryKey: ['bookings'] })
      qc.invalidateQueries({ queryKey: ['calendarBookings'] })
      // Report what the save COST, not just that it happened. `null` = the
      // impact was never computed (bookings didn't load) — then the toast says
      // nothing about counts rather than implying zero.
      if (cancelled === null) {
        toast.success('Расписание сохранено')
      } else if (cancelled === 0) {
        toast.success('Расписание сохранено. Записи не затронуты.')
      } else {
        toast.warning(`Расписание сохранено. Отменено записей: ${cancelled}.`, {
          duration: 10_000,
          action: { label: 'Записи', onClick: () => { window.location.href = '/master/bookings' } },
        })
      }
    },
    onError: (err) => handleMutationError(err),
  })

  // ── «Тип графика» — WEEKLY (per-day grid) vs CYCLIC (rotation) ──
  //
  // The switch is LOCAL view state, hydrated once from the server. Choosing
  // CYCLIC only reveals its form — nothing is written until the master fills it
  // and taps Save (the rotation fields are all required, so an eager write would
  // 400). Choosing WEEKLY, however, persists immediately IFF the server was
  // CYCLIC: the weekly grid is meaningless while a rotation is active, so
  // flipping back has to clear it server-side (the weekly schedule ROWS are a
  // separate entity and are left untouched). This is the targeted
  // /schedule-config endpoint, never the FULL-REPLACE profile PUT.
  const [scheduleType, setScheduleType] = useState<ScheduleType>('WEEKLY')
  const [scheduleTypeSynced, setScheduleTypeSynced] = useState(false)

  if (profile && !scheduleTypeSynced) {
    setScheduleTypeSynced(true)
    setScheduleType(profile.scheduleType === 'CYCLIC' ? 'CYCLIC' : 'WEEKLY')
  }

  const saveScheduleConfig = useMutation({
    mutationFn: (payload: SetScheduleConfigDto) => mastersApi.updateScheduleConfig(payload),
    onSuccess: (_r, payload) => {
      qc.invalidateQueries({ queryKey: ['master', 'me'] })
      qc.invalidateQueries({ queryKey: ['master', 'schedule-impact'] })
      qc.invalidateQueries({ queryKey: ['bookings'] })
      qc.invalidateQueries({ queryKey: ['calendarBookings'] })
      toast.success(
        payload.scheduleType === 'CYCLIC'
          ? 'Сменный график сохранён'
          : 'Расписание переключено на дни недели',
      )
    },
    onError: (err) => handleMutationError(err),
  })

  function changeScheduleType(next: ScheduleType) {
    setScheduleType(next)
    // Persist the clear-to-weekly only when the STORED type was CYCLIC — a
    // no-op WEEKLY→WEEKLY write would just churn the server for nothing.
    if (next === 'WEEKLY' && profile?.scheduleType === 'CYCLIC') {
      saveScheduleConfig.mutate({ scheduleType: 'WEEKLY' })
    }
  }

  // ── Buffer ──

  const bufferTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [buffer, setBuffer] = useState(profile?.bufferMinutes ?? 0)
  const [bufferSynced, setBufferSynced] = useState(false)

  if (profile && !bufferSynced) {
    setBufferSynced(true)
    setBuffer(profile.bufferMinutes ?? 0)
  }

  const saveBuffer = useCallback(
    (val: number) => {
      if (bufferTimer.current) clearTimeout(bufferTimer.current)
      bufferTimer.current = setTimeout(() => {
        if (!profile) return
        // Targeted buffer-only update — updateProfile is FULL-REPLACE and would
        // wipe address/geo/socials/specialization when sent a partial payload.
        mastersApi
          .updateBuffer(val)
          .then(() => {
            qc.invalidateQueries({ queryKey: ['master', 'me'] })
            toast.success('Перерыв сохранён')
          })
          .catch(handleMutationError)
      }, 1500)
    },
    [profile, qc],
  )

  useEffect(() => () => { if (bufferTimer.current) clearTimeout(bufferTimer.current) }, [])

  function selectBuffer(val: number) {
    setBuffer(val)
    saveBuffer(val)
  }

  // ── feature #13 — daily booking cap (anti-burnout). 0 = no limit. Individual masters only. ──

  const capTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [maxBookings, setMaxBookings] = useState(profile?.maxBookingsPerDay ?? 0)
  const [maxBookingsSynced, setMaxBookingsSynced] = useState(false)

  if (profile && !maxBookingsSynced) {
    setMaxBookingsSynced(true)
    setMaxBookings(profile.maxBookingsPerDay ?? 0)
  }

  const saveMaxBookings = useCallback(
    (val: number) => {
      if (capTimer.current) clearTimeout(capTimer.current)
      capTimer.current = setTimeout(() => {
        if (!profile) return
        // Targeted update — never route through the FULL-REPLACE updateProfile.
        mastersApi
          .updateMaxBookingsPerDay(val)
          .then(() => {
            qc.invalidateQueries({ queryKey: ['master', 'me'] })
            toast.success('Лимит записей сохранён')
          })
          .catch(handleMutationError)
      }, 1500)
    },
    [profile, qc],
  )

  useEffect(() => () => { if (capTimer.current) clearTimeout(capTimer.current) }, [])

  function selectMaxBookings(val: number) {
    setMaxBookings(val)
    saveMaxBookings(val)
  }

  // ── «Шаг записи» ──
  //
  // Lives HERE, next to буфер and лимит записей, because that is the group the
  // master is thinking in («как меня можно записать»). It used to sit in the
  // profile form for one reason only: `updateProfile` is FULL-REPLACE, so a
  // schedule-page write would have wiped address/geo/socials. That reason is
  // gone — `PUT /app/masters/me/slot-step` (V83) mutates this field and nothing
  // else, exactly like /buffer. The profile form no longer offers it: one value
  // editable in two places is worse than in one.
  const [slotStep, setSlotStep] = useState<number>(SLOT_STEP_DEFAULT)
  const [slotType, setSlotType] = useState<SlotType>(SLOT_TYPE_DEFAULT)
  const [slotStepSynced, setSlotStepSynced] = useState(false)

  if (profile && !slotStepSynced) {
    setSlotStepSynced(true)
    setSlotStep(isSlotStep(profile.slotStepMinutes) ? profile.slotStepMinutes : SLOT_STEP_DEFAULT)
    setSlotType(isSlotType(profile.slotType) ? profile.slotType : SLOT_TYPE_DEFAULT)
  }

  const saveSlotStep = useMutation({
    mutationFn: (payload: UpdateSlotStepRequest) => mastersApi.updateSlotStep(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['master', 'me'] })
      toast.success('Шаг записи сохранён')
    },
    onError: (err) => handleMutationError(err),
  })

  function selectSlotStep(val: number) {
    setSlotStep(val)
    // No debounce: this is a 6-way radio, not a slider — every tap is a decision,
    // and the immediate confirmation is what makes the live example trustworthy.
    // The type rides along so the two controls can never drift apart in storage.
    saveSlotStep.mutate({ slotStepMinutes: val, slotType })
  }

  function selectSlotType(val: SlotType) {
    setSlotType(val)
    // Same endpoint: `slotStepMinutes` is REQUIRED even when only the strategy
    // changed, so the currently-shown step is what we resend.
    saveSlotStep.mutate({ slotStepMinutes: slotStep, slotType: val })
  }

  // ── Exceptions calendar ──

  const { data: exceptions = [] } = useScheduleExceptions()
  const upsertException = useUpsertScheduleException()
  const deleteException = useDeleteScheduleException()

  const calendarStart = todayStr()
  const calendarDays = Array.from({ length: 30 }, (_, i) => addDays(calendarStart, i))

  const exceptionMap = new Map(exceptions.map((e) => [e.date, e]))

  function toggleDayOff(dateStr: string) {
    const existing = exceptionMap.get(dateStr)
    if (existing?.type === 'DAY_OFF') {
      deleteException.mutate(existing.id, {
        onError: () => toast.error('Ошибка удаления'),
      })
    } else {
      // F21 — literal `'DAY_OFF'` already narrows to ScheduleExceptionType.
      upsertException.mutate(
        { date: dateStr, type: 'DAY_OFF' },
        { onError: () => toast.error('Ошибка сохранения') },
      )
    }
  }

  // ── Explicit per-date setters used by the rich exception editor ──
  //
  // These used to be instant, silent upserts: no confirmation, no undo, no word
  // about the bookings already sitting on that date — while the PUT next to them
  // asked for confirmation twice. Two changes make the screen consistent:
  //
  //  1. On a date that HAS bookings, a narrowing action (выходной / особые часы)
  //     asks first and states how many. Note what it does NOT say: the backend
  //     `upsertScheduleException` cancels nothing — the exception only hides the
  //     day from NEW bookings. So the dialog says the existing records stay and
  //     have to be dealt with by hand. Claiming a cancellation here would be a
  //     lie in the other direction.
  //  2. On a date with nothing on it, the action lands instantly with a 5s undo
  //     toast (`useDeferredException`) instead of being irreversible-by-silence.
  //
  // `clearException` widens availability, so it can never harm a booking — it is
  // always the instant+undo path regardless of what is on the date.
  const deferredException = useDeferredException()
  const [pendingException, setPendingException] = useState<
    | { kind: 'DAY_OFF'; date: string; affected: number }
    | { kind: 'CUSTOM_HOURS'; date: string; startTime: string; endTime: string; affected: number }
    | null
  >(null)

  /** A local stand-in row so the calendar reflects the choice during the undo window. */
  function optimisticEntry(date: string, type: ExceptionEntry['type'], startTime?: string, endTime?: string) {
    return (prev: ExceptionEntry[]): ExceptionEntry[] => [
      ...prev.filter((e) => e.date !== date),
      { id: `${PENDING_ID_PREFIX}${date}`, date, type, ...(startTime ? { startTime, endTime } : {}) },
    ]
  }

  function applyDayOff(dateStr: string) {
    deferredException.enqueue({
      date: dateStr,
      message: `${formatDate(dateStr)} — выходной`,
      optimistic: optimisticEntry(dateStr, 'DAY_OFF'),
      // `mutateAsync`, not `mutate`: the hook needs the rejection to roll the
      // calendar back to server truth — a failed save that only toasts would
      // leave the date painted «выходной» while it stays bookable.
      commit: () => upsertException.mutateAsync({ date: dateStr, type: 'DAY_OFF' }),
      errorMessage: 'Не удалось сделать день выходным',
    })
  }

  function applyCustomHours(dateStr: string, startTime: string, endTime: string) {
    deferredException.enqueue({
      date: dateStr,
      message: `${formatDate(dateStr)} — особые часы ${startTime}–${endTime}`,
      optimistic: optimisticEntry(dateStr, 'CUSTOM_HOURS', startTime, endTime),
      // CUSTOM_HOURS replaces the weekly schedule for that date; the backend
      // requires both times, end > start and a ≥30-минут window (the calendar
      // blocks Save before we get here).
      commit: () =>
        upsertException.mutateAsync({ date: dateStr, type: 'CUSTOM_HOURS', startTime, endTime }),
      errorMessage: 'Не удалось сохранить особые часы',
    })
  }

  function setDayOff(dateStr: string) {
    const affected = bookingsOnDate(impactList, dateStr, masterTz).length
    if (affected > 0) setPendingException({ kind: 'DAY_OFF', date: dateStr, affected })
    else applyDayOff(dateStr)
  }

  function setCustomHours(dateStr: string, startTime: string, endTime: string) {
    const affected = bookingsOutsideWindow(impactList, dateStr, startTime, endTime, masterTz).length
    if (affected > 0) setPendingException({ kind: 'CUSTOM_HOURS', date: dateStr, startTime, endTime, affected })
    else applyCustomHours(dateStr, startTime, endTime)
  }

  function clearException(dateStr: string) {
    const existing = exceptionMap.get(dateStr)
    if (!existing) return
    // The row on this date is still only the optimistic stand-in from a
    // not-yet-committed queued action — its id is `pending-<date>`, never a real
    // server id. "Clearing" it here does NOT mean DELETE /schedule-exceptions/
    // pending-… (the server answers that with 404, which — since the rollback
    // fix — now surfaces as a rollback + error toast on an action that is
    // actually valid). It means CANCELLING the queued action: `undo` restores the
    // pre-action snapshot and drops the pending commit, so the date returns to a
    // normal working day with no server round-trip. If the queue already flushed
    // (rare post-commit / pre-refetch window) `undo` is a no-op and the
    // invalidation already in flight brings back the real, deletable server row —
    // still no 404.
    if (existing.id.startsWith(PENDING_ID_PREFIX)) {
      deferredException.undo(dateStr)
      return
    }
    deferredException.enqueue({
      date: dateStr,
      message: `${formatDate(dateStr)} — обычный рабочий день`,
      optimistic: (prev) => prev.filter((e) => e.date !== dateStr),
      commit: () => deleteException.mutateAsync(existing.id),
      errorMessage: 'Не удалось вернуть обычный рабочий день',
    })
  }

  function confirmPendingException() {
    const p = pendingException
    setPendingException(null)
    if (!p) return
    if (p.kind === 'DAY_OFF') applyDayOff(p.date)
    else applyCustomHours(p.date, p.startTime, p.endTime)
  }

  // ── Vacation ──

  const setVacation = useSetVacation()
  const [vacStart, setVacStart] = useState(profile?.vacationStart ?? '')
  const [vacEnd, setVacEnd] = useState(profile?.vacationEnd ?? '')
  const [vacSynced, setVacSynced] = useState(false)

  if (profile && !vacSynced) {
    setVacSynced(true)
    setVacStart(profile.vacationStart ?? '')
    setVacEnd(profile.vacationEnd ?? '')
  }

  function handleSetVacation() {
    setVacation.mutate(
      { vacationStart: vacStart || undefined, vacationEnd: vacEnd || undefined },
      {
        onSuccess: (result) => {
          qc.invalidateQueries({ queryKey: ['master', 'me'] })
          if (result.affectedBookingsCount > 0) {
            toast.warning(
              `Отпуск установлен. У вас ${result.affectedBookingsCount} записей в этот период.`,
            )
          } else {
            toast.success('Отпуск установлен')
          }
        },
        onError: () => toast.error('Ошибка сохранения'),
      },
    )
  }

  function clearVacation() {
    setVacation.mutate(
      {},
      {
        onSuccess: () => {
          setVacStart('')
          setVacEnd('')
          toast.success('Отпуск отменён')
        },
        onError: () => toast.error('Ошибка'),
      },
    )
  }

  // ── Time blocks ──

  const [blockSheetOpen, setBlockSheetOpen] = useState(false)
  const [blockDate, setBlockDate] = useState('')
  const calendarEnd = addDays(calendarStart, 30)
  const { data: timeBlocks = [] } = useTimeBlocks(
    new Date(calendarStart + 'T00:00:00').toISOString(),
    new Date(calendarEnd + 'T00:00:00').toISOString(),
  )
  const deleteTimeBlock = useDeleteTimeBlock()

  function openBlockSheet(dateStr: string) {
    setBlockDate(dateStr)
    setBlockSheetOpen(true)
  }

  // ── Render ──

  function toggle(key: string) {
    setScheduleDirty(true)
    setSchedule((prev) => ({
      ...prev,
      // Wave 11a — `prev[key]` is `DaySchedule | undefined` under
      // `noUncheckedIndexedAccess`; toggle is only invoked from the
      // editor row for an existing DAYS.key, and defaultSchedule()
      // seeds every key. Spread-then-merge needs a non-undefined source.
      [key]: { ...prev[key]!, enabled: !prev[key]!.enabled },
    }))
  }

  function setTime(key: string, field: 'startTime' | 'endTime', value: string) {
    setScheduleDirty(true)
    setSchedule((prev) => ({
      ...prev,
      [key]: { ...prev[key]!, [field]: value },
    }))
  }

  // Split day — add / drop / edit the extra bookable windows of one weekday.
  function addInterval(key: string) {
    setScheduleDirty(true)
    setSchedule((prev) => addDayInterval(prev, key))
  }
  function removeInterval(key: string, index: number) {
    setScheduleDirty(true)
    setSchedule((prev) => removeDayInterval(prev, key, index))
  }
  function setIntervalTime(key: string, index: number, field: 'startTime' | 'endTime', value: string) {
    setScheduleDirty(true)
    setSchedule((prev) => setDayIntervalTime(prev, key, index, field, value))
  }

  // Bulk-apply: copy one day's hours onto every day / the weekday block. Local
  // state only — the master still taps "Сохранить расписание" to persist.
  function applyToAll(key: string) {
    setScheduleDirty(true)
    setSchedule((prev) => applyHoursToSchedule(prev, key, DAYS.map((d) => d.key)))
    toast.success('Часы скопированы на все дни')
  }
  function applyToWeekdays(key: string) {
    setScheduleDirty(true)
    setSchedule((prev) => applyHoursToSchedule(prev, key, WEEKDAY_KEYS))
    toast.success('Часы скопированы на будни (Пн–Пт)')
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-40 rounded-lg motion-shimmer" />
        {Array.from({ length: 7 }).map((_, i) => <div key={i} className="h-14 w-full rounded-2xl motion-shimmer" />)}
      </div>
    )
  }

  // The profile failed to load — say so. Rendering `defaultSchedule()` here (as
  // this used to) paints seven switched-off days that look exactly like a saved
  // schedule of «не работаю никогда»: the master reads it as «моё расписание
  // стёрлось», and one Save on top of that guess would make it true.
  if (isError) {
    return (
      <div
        data-testid="schedule-load-error"
        className="rounded-2xl border border-border-rest bg-surface-tinted p-6 text-center"
      >
        <p className="text-sm font-medium text-foreground">Не удалось загрузить расписание</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Расписание не изменилось — мы просто не смогли его получить. Проверьте соединение и попробуйте ещё раз.
        </p>
        <Button className="mt-4 rounded-2xl" onClick={() => refetch()} disabled={isFetching}>
          {isFetching ? 'Загружаем…' : 'Повторить'}
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <Section title="Тип графика" description="Как устроены ваши рабочие дни">
        <SegmentedControl
          aria-label="Тип графика"
          variant="enclosed"
          fill="equal"
          value={scheduleType}
          onValueChange={changeScheduleType}
          disabled={saveScheduleConfig.isPending}
        >
          <SegmentedControlItem value="WEEKLY">По дням недели</SegmentedControlItem>
          <SegmentedControlItem value="CYCLIC">Сменный график</SegmentedControlItem>
        </SegmentedControl>
      </Section>

      {scheduleType === 'WEEKLY' ? (
        <>
          <p className="rounded-xl border border-border-rest bg-surface-tinted px-4 py-2.5 text-sm text-foreground/70">
            Включите рабочие дни и часы, затем сохраните — так у клиентов откроется запись к вам.
          </p>

          <ScheduleWeeklyEditor
            schedule={schedule}
            onToggle={toggle}
            onSetTime={setTime}
            onApplyToAll={applyToAll}
            onApplyToWeekdays={applyToWeekdays}
            splitDay
            onAddInterval={addInterval}
            onRemoveInterval={removeInterval}
            onSetIntervalTime={setIntervalTime}
            onSave={() => save.mutate()}
            isSaving={save.isPending}
            impact={saveImpact}
            slotStepMinutes={slotStep}
          />
        </>
      ) : (
        <CyclicScheduleEditor
          initial={{
            cycleWorkDays: profile?.cycleWorkDays,
            cycleOffDays: profile?.cycleOffDays,
            cycleAnchorDate: profile?.cycleAnchorDate,
            // Server serialises LocalTime as HH:mm:ss — TimeInput wants HH:mm.
            cycleStartTime: profile?.cycleStartTime?.slice(0, 5),
            cycleEndTime: profile?.cycleEndTime?.slice(0, 5),
            scheduleEffectiveFrom: profile?.scheduleEffectiveFrom,
            scheduleEffectiveTo: profile?.scheduleEffectiveTo,
          }}
          today={calendarStart}
          onSave={(payload) => saveScheduleConfig.mutate(payload)}
          isSaving={saveScheduleConfig.isPending}
        />
      )}

      <BufferSelector
        buffer={buffer}
        onSelect={selectBuffer}
      />

      {/* One Section for both controls: the strategy decides whether the step is
          read at all, so splitting them into two cards would hide that dependency
          behind a scroll. */}
      <Section title="Шаг записи" description="Как и через какие промежутки клиенту предлагается время">
        <SlotStepSelector
          value={slotStep}
          onChange={selectSlotStep}
          slotType={slotType}
          onSlotTypeChange={selectSlotType}
          disabled={saveSlotStep.isPending}
        />
      </Section>

      {/* feature #13 — daily cap is per individual master; salon-owner caps would be salon-wide
          (out of scope), so hide the control for salon owners. */}
      {profile?.profileType !== 'SALON_OWNER' && (
        <MaxBookingsSelector value={maxBookings} onSelect={selectMaxBookings} />
      )}

      <ExceptionCalendar
        today={calendarStart}
        exceptionMap={exceptionMap}
        exceptionCount={exceptions.length}
        onToggleDayOff={toggleDayOff}
        onSetDayOff={setDayOff}
        onSetCustomHours={setCustomHours}
        onClearException={clearException}
        slotStepMinutes={slotStep}
      />

      <VacationSection
        onVacation={!!profile?.onVacation}
        vacationEnd={profile?.vacationEnd}
        vacStart={vacStart}
        vacEnd={vacEnd}
        onVacStartChange={setVacStart}
        onVacEndChange={setVacEnd}
        onSetVacation={handleSetVacation}
        onClearVacation={clearVacation}
        isSaving={setVacation.isPending}
      />

      <TimeBlocksSection
        timeBlocks={timeBlocks}
        calendarDays={calendarDays}
        onOpenSheet={openBlockSheet}
      />

      {/* T1.5 — recurring weekly breaks. The flag is default-ON since the Фаза-4
          schedule pass; what remains is an emergency kill-switch
          (NEXT_PUBLIC_RECURRING_BREAKS_ENABLED=false), not a dark-launch gate. */}
      {isRecurringBreaksEnabled() && <RecurringBreaksSection />}

      {/* Narrowing a single date when that date already has bookings. The
          exception hides the day from NEW bookings — the existing ones are NOT
          cancelled server-side, so the copy tells the master they stay and are
          theirs to handle. */}
      <AlertDialog open={!!pendingException} onOpenChange={(o) => { if (!o) setPendingException(null) }}>
        <AlertDialogContent data-testid="exception-confirm-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pendingException && `На ${formatDate(pendingException.date)} есть записи: ${pendingException.affected}`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pendingException?.kind === 'DAY_OFF'
                ? 'Выходной закроет этот день для новых записей. Уже существующие записи останутся — если вы не работаете, отмените их вручную в разделе «Записи».'
                : 'Особые часы закроют для новых записей всё время вне окна. Записи, которые в него не попадают, останутся — отмените их вручную в разделе «Записи», если не сможете их принять.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Отмена</AlertDialogCancel>
            <AlertDialogAction data-testid="exception-confirm-apply" onClick={confirmPendingException}>
              Продолжить
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <TimeBlockSheet
        open={blockSheetOpen}
        onOpenChange={setBlockSheetOpen}
        date={blockDate}
        existingBlocks={timeBlocks.filter((b) => b.startsAt.startsWith(blockDate))}
        onDelete={(id) => deleteTimeBlock.mutate(id)}
        isDeleting={deleteTimeBlock.isPending}
      />
    </div>
  )
}
