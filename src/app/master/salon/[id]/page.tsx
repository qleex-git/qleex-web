'use client'

// F101: migrated to `next/image` (prod hosts in next.config.ts remotePatterns).

import { useState, useMemo, useCallback, useRef, useEffect } from 'react'
import { Card } from '@/components/ui/card'
import Image from 'next/image'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, CalendarDays, Star, TrendingUp, Clock, Palmtree } from 'lucide-react'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { useSalonMasters } from '@/hooks/useSalonMasters'
import {
  useSalonMasterExceptions,
  useUpsertSalonMasterException,
  useDeleteSalonMasterException,
  useSetSalonMasterVacation,
  useSetSalonMasterBuffer,
  useSetSalonMasterSlotStep,
  useSalonMasterTimeBlocks,
  useCreateSalonMasterTimeBlock,
  useDeleteSalonMasterTimeBlock,
  useSalonMasterDetailStats,
} from '@/hooks/useSalonMasterSchedule'
import { useReplaceSalonMasterSchedule, useReplaceSalonMasterServices } from '@/hooks/useSalonMasters'
import { PeriodSelector, computePeriod, type Period } from '@/components/master/PeriodSelector'
import { EarningsChart } from '@/components/master/EarningsChart'
import { BufferSelector } from '@/app/master/schedule/BufferSelector'
import { ExceptionCalendar } from '@/app/master/schedule/ExceptionCalendar'
import { VacationSection } from '@/app/master/schedule/VacationSection'
import { TimeBlocksSection } from '@/app/master/schedule/TimeBlocksSection'
import { ScheduleWeeklyEditor } from '@/app/master/schedule/ScheduleWeeklyEditor'
import { TimeBlockSheet } from '@/components/master/TimeBlockSheet'
import { SalonMasterServicesSheet } from '@/components/master/SalonMasterServicesSheet'
import { StatCard } from '@/components/master/dashboard/shared'
import { Section } from '@/components/master/MasterForm'
import {
  SlotStepSelector,
  SLOT_STEP_DEFAULT,
  SLOT_TYPE_DEFAULT,
  isSlotStep,
  isSlotType,
  type SlotType,
} from '@/components/master/SlotStepSelector'
import { DAYS, defaultSchedule, todayStr, addDays, applyHoursToSchedule, WEEKDAY_KEYS, type Schedule, type ExceptionEntry } from '@/app/master/schedule/schedule-utils'
import { useTodayDateString } from '@/hooks/useToday'
import type { RevenueByDay, ScheduleExceptionType } from '@/types/api'

type ChartMode = 'revenue' | 'bookings'

export default function SalonMasterDetailPage() {
  const auth = useRequireAuth()
  const params = useParams<{ id: string }>()
  const smId = params.id
  // ── Data ──
  const { data: masters, isLoading: mastersLoading } = useSalonMasters()
  const master = masters?.find(m => m.id === smId)

  // ── Stats ──
  const [period, setPeriod] = useState<Period>(() => computePeriod('month', 0))
  const [chartMode, setChartMode] = useState<ChartMode>('revenue')
  const { from, to } = period
  const { data: stats, isLoading: statsLoading } = useSalonMasterDetailStats(smId, from, to)

  const handlePeriodChange = (p: Period) => {
    setPeriod(p)
  }

  const chartData: RevenueByDay[] = useMemo(() => {
    if (!stats) return []
    const timeline = chartMode === 'revenue' ? stats.revenueTimeline : stats.bookingTimeline
    return timeline.map(p => ({
      date: p.date,
      totalRubles: chartMode === 'revenue' ? p.value / 100 : p.value,
      paidBookingsCount: 0,
    }))
  }, [stats, chartMode])

  // ── Schedule ──
  const [schedule, setSchedule] = useState<Schedule>(defaultSchedule())
  const [scheduleSynced, setScheduleSynced] = useState(false)

  useEffect(() => {
    if (!master?.schedule || scheduleSynced) return
    // Initial sync of server schedule into editable local state. The `scheduleSynced`
    // flag ensures this runs exactly once when the server data arrives — subsequent
    // edits are user-driven and must not be overwritten by the fetched snapshot.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-shot server→local hydration
    setScheduleSynced(true)
    const next = defaultSchedule()
    for (const slot of master.schedule) {
      next[slot.dayOfWeek] = { enabled: true, startTime: slot.startTime, endTime: slot.endTime }
    }
     
    setSchedule(next)
  }, [master, scheduleSynced])

  const replaceSchedule = useReplaceSalonMasterSchedule()
  const handleSaveSchedule = useCallback(() => {
    // Wave 11a — `schedule[key]` is `DaySchedule | undefined` under
    // `noUncheckedIndexedAccess`; defaultSchedule() seeds every DAYS.key,
    // and there is no codepath that strips keys before this call.
    const slots = DAYS.filter(({ key }) => schedule[key]!.enabled)
      .map(({ key }) => ({ dayOfWeek: key, startTime: schedule[key]!.startTime, endTime: schedule[key]!.endTime }))
    replaceSchedule.mutate({ id: smId, slots })
  }, [schedule, smId, replaceSchedule])

  // ── Buffer ──
  const setBuffer = useSetSalonMasterBuffer(smId)
  const bufferTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const handleBufferSelect = useCallback((val: number) => {
    if (bufferTimerRef.current) clearTimeout(bufferTimerRef.current)
    bufferTimerRef.current = setTimeout(() => setBuffer.mutate(val), 1500)
  }, [setBuffer])
  useEffect(() => () => { if (bufferTimerRef.current) clearTimeout(bufferTimerRef.current) }, [])

  // ── Slot step + type ──
  //
  // Lives next to буфер because it is the same question («как меня можно
  // записать»), and because the two interact: the «без окон» strategy anchors on
  // booking ends PLUS this buffer. Until the backend grew
  // `/salon-masters/{id}/slot-step`, a salon master had no step of its own at all
  // — the owner could only tune буфер and hope.
  const saveSlotStep = useSetSalonMasterSlotStep(smId)
  const [slotStep, setSlotStep] = useState<number>(SLOT_STEP_DEFAULT)
  const [slotType, setSlotType] = useState<SlotType>(SLOT_TYPE_DEFAULT)
  const [slotSynced, setSlotSynced] = useState(false)

  if (master && !slotSynced) {
    setSlotSynced(true)
    setSlotStep(isSlotStep(master.slotStepMinutes) ? master.slotStepMinutes : SLOT_STEP_DEFAULT)
    setSlotType(isSlotType(master.slotType) ? master.slotType : SLOT_TYPE_DEFAULT)
  }

  // `slotStepMinutes` is required by the endpoint even when only the strategy
  // moved, so both controls resend the pair.
  const handleSlotStepSelect = useCallback((val: number) => {
    setSlotStep(val)
    saveSlotStep.mutate({ slotStepMinutes: val, slotType })
  }, [saveSlotStep, slotType])

  const handleSlotTypeSelect = useCallback((val: SlotType) => {
    setSlotType(val)
    saveSlotStep.mutate({ slotStepMinutes: slotStep, slotType: val })
  }, [saveSlotStep, slotStep])

  // ── Exceptions ──
  const { data: exceptions } = useSalonMasterExceptions(smId)
  const upsertException = useUpsertSalonMasterException(smId)
  const deleteException = useDeleteSalonMasterException(smId)

  const exceptionMap = useMemo(() => {
    const map = new Map<string, ExceptionEntry>()
    for (const exc of exceptions ?? []) {
      map.set(exc.date, { id: exc.id, date: exc.date, type: exc.type as ScheduleExceptionType, startTime: exc.startTime ?? undefined, endTime: exc.endTime ?? undefined, note: exc.note ?? undefined })
    }
    return map
  }, [exceptions])

  // F4 — recompute the 30-day window when local midnight crosses. Previously
  // the empty-deps memo froze the value at mount: a master opening the page
  // at 23:59 would still see yesterday's date range a minute later, and any
  // time-block they tried to create that morning would target the wrong day.
  // `useToday` from @/hooks/useToday provides the SSR-safe midnight tick.
  const todayKey = useTodayDateString()
  // F4: `todayKey` is the explicit dep that triggers recomputation when local
  // midnight crosses; `todayStr()` is a module function call that produces
  // different output across midnight but ESLint can't see it.
  const calendarDays = useMemo(
    () => Array.from({ length: 30 }, (_, i) => addDays(todayStr(), i)),
    [todayKey], // eslint-disable-line react-hooks/exhaustive-deps
  )

  const handleToggleDayOff = useCallback((date: string) => {
    const existing = exceptionMap.get(date)
    if (existing?.type === 'DAY_OFF') {
      deleteException.mutate(existing.id)
    } else {
      // F21 — `'DAY_OFF'` is already a member of the
      // `ScheduleExceptionType` literal union; the cast was a no-op that
      // disabled the compiler from flagging a future union rename.
      upsertException.mutate({ date, type: 'DAY_OFF' })
    }
  }, [exceptionMap, upsertException, deleteException])


  // ── Vacation ──
  const setVacation = useSetSalonMasterVacation(smId)
  const [vacStart, setVacStart] = useState('')
  const [vacEnd, setVacEnd] = useState('')
  const [vacSynced, setVacSynced] = useState(false)
  useEffect(() => {
    if (master && !vacSynced) {
      // One-shot server→local hydration of vacation range; user edits after this must not
      // be overwritten when the master fetch revalidates.
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-shot server→local hydration
      setVacSynced(true)
       
      setVacStart(master.vacationStart ?? '')
       
      setVacEnd(master.vacationEnd ?? '')
    }
  }, [master, vacSynced])

  const handleSetVacation = useCallback(() => {
    if (!vacStart || !vacEnd) return
    setVacation.mutate({ vacationStart: vacStart, vacationEnd: vacEnd })
  }, [vacStart, vacEnd, setVacation])

  const handleClearVacation = useCallback(() => {
    setVacation.mutate({})
    setVacStart('')
    setVacEnd('')
  }, [setVacation])

  // ── Time Blocks ──
  // F4 — same midnight-tick dependency as `calendarDays` above; otherwise the
  // time-block fetch window goes stale at midnight and the master misses
  // brand-new blocks until the page reloads.
  // F4: see calendarDays above for the todayKey-only-deps rationale.
  const blockFrom = useMemo(() => new Date(todayStr()).toISOString(), [todayKey]) // eslint-disable-line react-hooks/exhaustive-deps
  const blockTo = useMemo(() => { const d = new Date(todayStr()); d.setDate(d.getDate() + 30); return d.toISOString() }, [todayKey]) // eslint-disable-line react-hooks/exhaustive-deps
  const { data: timeBlocks } = useSalonMasterTimeBlocks(smId, blockFrom, blockTo)
  // F2 — save the mutation so TimeBlockSheet can call it (was discarded
  // before, leaving salon-master block creation completely non-functional
  // from this page).
  const createTimeBlock = useCreateSalonMasterTimeBlock(smId)
  const deleteTimeBlock = useDeleteSalonMasterTimeBlock(smId)
  const [timeBlockDate, setTimeBlockDate] = useState<string | null>(null)

  // ── Services ──
  const replaceServices = useReplaceSalonMasterServices()
  const [showServicesSheet, setShowServicesSheet] = useState(false)

  if (!auth) return null

  if (!master) {
    // Still loading the owner's roster → skeleton. Loaded but this id isn't in it (foreign salon /
    // deleted / no access) → not-found, not a perpetual shimmer. useSalonMasters is owner-scoped,
    // so this also covers a non-owner deep-linking by UUID.
    if (mastersLoading) {
      return (
        <div className="space-y-4">
          <div className="h-8 w-40 rounded-xl motion-shimmer" />
          <div className="h-24 rounded-2xl motion-shimmer" />
          <div className="h-64 rounded-2xl motion-shimmer" />
        </div>
      )
    }
    return (
      <div className="py-16 text-center">
        <p className="text-base font-medium text-foreground">Мастер не найден</p>
        <p className="mt-1 text-sm text-muted-foreground">Возможно, он удалён или у вас нет доступа.</p>
        <Link href="/master/salon" className="mt-4 inline-block text-sm font-medium text-primary hover:underline">← К салону</Link>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* ═══ HEADER ═══ */}
      <div className="flex items-center gap-3">
        <Link
          href="/master/salon"
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-border-rest text-text-secondary hover:bg-surface-tinted"
        >
          <ArrowLeft size={16} />
        </Link>
        <div className="flex items-center gap-3 flex-1 min-w-0">
          {master.avatarUrl ? (
            <Image src={master.avatarUrl} alt="" width={40} height={40} className="h-10 w-10 rounded-full object-cover shrink-0" />
          ) : (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-tinted text-sm font-semibold text-foreground/50">
              {master.displayName.charAt(0)}
            </div>
          )}
          <div className="min-w-0">
            <h1 className="font-display text-xl font-semibold text-foreground truncate">{master.displayName}</h1>
            <div className="flex items-center gap-2">
              {master.onVacation && (
                <span className="inline-flex items-center gap-1 rounded-full bg-accent/10 px-2 py-0.5 text-xs font-semibold text-accent">
                  <Palmtree size={10} /> В отпуске
                </span>
              )}
              {master.bufferMinutes > 0 && (
                <span className="inline-flex items-center gap-1 text-xs text-foreground/40">
                  <Clock size={10} /> буфер {master.bufferMinutes} мин
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ═══ STATS ═══ */}
      {statsLoading ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-24 rounded-2xl motion-shimmer" />)}
        </div>
      ) : stats ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" data-testid="sm-detail-stats">
          <StatCard label="Записей" value={stats.totalBookings} sub="за период" icon={<CalendarDays size={16} />} color="text-primary" />
          <StatCard label="Выручка" value={`${(stats.gmvKopecks / 100).toLocaleString('ru-RU')} ₽`} sub="за период" icon={<TrendingUp size={16} />} color="text-accent" />
          <StatCard label="Завершено" value={stats.completedBookings} sub={stats.completionRate != null ? `${Math.round(stats.completionRate)}%` : 'мало данных'} icon={<TrendingUp size={16} />} color="text-state-success" />
          <Card variant="flat" padding="sm">
            <div className="flex items-center gap-2">
              <Star size={16} className="text-accent" />
              <p className="text-sm font-medium text-foreground/70">Рейтинг</p>
            </div>
            {stats.avgRating != null ? (
              <>
                <p className="mt-1.5 flex items-center gap-1 font-display text-2xl font-bold text-foreground">
                  {stats.avgRating.toFixed(1)} <Star size={16} className="fill-accent text-accent" />
                </p>
                <p className="text-sm text-foreground/50">{stats.reviewCount} отзывов</p>
              </>
            ) : (
              <p className="mt-2 text-sm text-foreground/50">Пока нет отзывов</p>
            )}
          </Card>
        </div>
      ) : null}

      {/* ═══ CHART ═══ */}
      {stats && (
        <Card asChild variant="flat" padding="md" className="space-y-4">
        <section>
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-foreground">Динамика</h2>
            <div className="flex gap-1">
              <button onClick={() => setChartMode('revenue')} className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${chartMode === 'revenue' ? 'bg-foreground text-background' : 'text-foreground/50 hover:bg-surface-tinted'}`}>
                Выручка
              </button>
              <button onClick={() => setChartMode('bookings')} className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${chartMode === 'bookings' ? 'bg-foreground text-background' : 'text-foreground/50 hover:bg-surface-tinted'}`}>
                Записи
              </button>
            </div>
          </div>
          <PeriodSelector value={period} onChange={handlePeriodChange} />
          <EarningsChart data={chartData} />
        </section>
        </Card>
      )}

      {/* ═══ SCHEDULE ═══ */}
      <ScheduleWeeklyEditor
        schedule={schedule}
        // Wave 11a — `s[key]` is `DaySchedule | undefined` under
        // `noUncheckedIndexedAccess`; spread-then-merge needs a non-
        // undefined source. Editor only emits keys from the rendered
        // DAYS list, all of which defaultSchedule() seeds.
        onToggle={(key) => setSchedule(s => ({ ...s, [key]: { ...s[key]!, enabled: !s[key]!.enabled } }))}
        onSetTime={(key, field, value) => setSchedule(s => ({ ...s, [key]: { ...s[key]!, [field]: value } }))}
        onApplyToAll={(key) => setSchedule(s => applyHoursToSchedule(s, key, DAYS.map(d => d.key)))}
        onApplyToWeekdays={(key) => setSchedule(s => applyHoursToSchedule(s, key, WEEKDAY_KEYS))}
        onSave={handleSaveSchedule}
        isSaving={replaceSchedule.isPending}
      />

      <BufferSelector buffer={master.bufferMinutes} onSelect={handleBufferSelect} />

      <Section title="Шаг записи" description="Как и через какие промежутки клиенту предлагается время">
        <SlotStepSelector
          value={slotStep}
          onChange={handleSlotStepSelect}
          slotType={slotType}
          onSlotTypeChange={handleSlotTypeSelect}
          disabled={saveSlotStep.isPending}
        />
      </Section>

      {/* Фаза 4 — the exception calendar now pages by month off `today` instead
          of taking a fixed 30-day list. Reuse the head of `calendarDays`: it is
          already memoised against the midnight tick, so no second clock here. */}
      <ExceptionCalendar
        today={calendarDays[0] ?? todayStr()}
        exceptionMap={exceptionMap}
        onToggleDayOff={handleToggleDayOff}
      />

      <VacationSection
        onVacation={master.onVacation}
        vacationEnd={master.vacationEnd ?? undefined}
        vacStart={vacStart}
        vacEnd={vacEnd}
        onVacStartChange={setVacStart}
        onVacEndChange={setVacEnd}
        onSetVacation={handleSetVacation}
        onClearVacation={handleClearVacation}
        isSaving={setVacation.isPending}
      />

      <TimeBlocksSection
        timeBlocks={timeBlocks ?? []}
        calendarDays={calendarDays}
        onOpenSheet={setTimeBlockDate}
      />

      {timeBlockDate != null && (
        <TimeBlockSheet
          open={true}
          onOpenChange={(v) => { if (!v) setTimeBlockDate(null) }}
          date={timeBlockDate}
          existingBlocks={timeBlocks?.filter(b => b.startsAt.startsWith(timeBlockDate)) ?? []}
          onDelete={(id) => deleteTimeBlock.mutate(id)}
          isDeleting={deleteTimeBlock.isPending}
          // F2 — route block creation through the salon-master mutation,
          // not the personal-master default the sheet would otherwise use.
          onCreate={(data, opts) => createTimeBlock.mutate(data, opts)}
          isCreating={createTimeBlock.isPending}
        />
      )}

      {/* ═══ SERVICES ═══ */}
      <Card asChild variant="flat" padding="md">
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-base font-semibold text-foreground">Услуги</h2>
          <button
            onClick={() => setShowServicesSheet(true)}
            className="text-sm font-medium text-primary hover:underline"
          >
            Редактировать
          </button>
        </div>
        {master.services.length === 0 ? (
          <p className="text-sm text-foreground/50">Нет услуг</p>
        ) : (
          <div className="space-y-2">
            {master.services.map((s, i) => (
              <div key={s.id ?? i} className="flex items-center justify-between text-sm">
                <span className="min-w-0 flex-1 truncate text-foreground">{s.name}</span>
                <span className="shrink-0 text-foreground/50">{s.price.toLocaleString('ru-RU')} ₽ · {s.durationMinutes} мин</span>
              </div>
            ))}
          </div>
        )}
      </section>
      </Card>

      <SalonMasterServicesSheet
        open={showServicesSheet}
        onOpenChange={setShowServicesSheet}
        master={master}
        onSave={(services) => replaceServices.mutate({ id: smId, services })}
        isPending={replaceServices.isPending}
      />
    </div>
  )
}
