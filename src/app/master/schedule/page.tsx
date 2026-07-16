'use client'

import { useState, useCallback, useRef, useEffect, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { mastersApi } from '@/lib/api'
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
import { DAYS, defaultSchedule, todayStr, addDays, applyHoursToSchedule, WEEKDAY_KEYS, type Schedule } from './schedule-utils'
import { ScheduleWeeklyEditor } from './ScheduleWeeklyEditor'
import { BufferSelector } from './BufferSelector'
import { MaxBookingsSelector } from './MaxBookingsSelector'
import { ExceptionCalendar } from './ExceptionCalendar'
import { VacationSection } from './VacationSection'
import { TimeBlocksSection } from './TimeBlocksSection'
import { RecurringBreaksSection } from './RecurringBreaksSection'
import { isRecurringBreaksEnabled } from '@/lib/features'

export default function MasterSchedulePage() {
  const qc = useQueryClient()
  const [schedule, setSchedule] = useState<Schedule>(defaultSchedule())

  const { data: profile, isLoading } = useQuery({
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
    for (const slot of profile.schedule) {
      next[slot.dayOfWeek] = {
        enabled: true,
        startTime: slot.startTime,
        endTime: slot.endTime,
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

  const save = useMutation({
    mutationFn: () => {
      // Wave 11a — `schedule[key]` is `DaySchedule | undefined` under
      // `noUncheckedIndexedAccess`; `defaultSchedule()` seeds every
      // DAYS.key, so a missing entry is a bug we'd want to throw on.
      const slots = DAYS
        .filter(({ key }) => schedule[key]!.enabled)
        .map(({ key }) => ({
          dayOfWeek: key,
          startTime: schedule[key]!.startTime,
          endTime: schedule[key]!.endTime,
        }))
      return mastersApi.replaceSchedule(slots)
    },
    onSuccess: () => {
      // Edits are now persisted → allow the effect to re-hydrate from the
      // freshly-invalidated server value (they match, so no visual jump).
      setScheduleDirty(false)
      qc.invalidateQueries({ queryKey: ['master', 'me'] })
      toast.success('Расписание сохранено')
    },
    onError: (err) => handleMutationError(err),
  })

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

  return (
    <div className="space-y-8">
      <p className="rounded-xl border border-border-rest bg-surface-tinted px-4 py-2.5 text-[13px] text-foreground/70">
        Включите рабочие дни и часы, затем сохраните — так у клиентов откроется запись к вам.
      </p>

      <ScheduleWeeklyEditor
        schedule={schedule}
        onToggle={toggle}
        onSetTime={setTime}
        onApplyToAll={applyToAll}
        onApplyToWeekdays={applyToWeekdays}
        onSave={() => save.mutate()}
        isSaving={save.isPending}
      />

      <BufferSelector
        buffer={buffer}
        onSelect={selectBuffer}
      />

      {/* feature #13 — daily cap is per individual master; salon-owner caps would be salon-wide
          (out of scope), so hide the control for salon owners. */}
      {profile?.profileType !== 'SALON_OWNER' && (
        <MaxBookingsSelector value={maxBookings} onSelect={selectMaxBookings} />
      )}

      <ExceptionCalendar
        calendarDays={calendarDays}
        exceptionMap={exceptionMap}
        onToggleDayOff={toggleDayOff}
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

      {/* T1.5 — recurring weekly breaks (dark-launched; section absent when the flag is off). */}
      {isRecurringBreaksEnabled() && <RecurringBreaksSection />}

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
