'use client'

import { useState, useCallback, useRef, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { mastersApi } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import {
  useScheduleExceptions,
  useUpsertScheduleException,
  useDeleteScheduleException,
} from '@/hooks/useScheduleExceptions'
import { useSetVacation } from '@/hooks/useVacation'
import { useTimeBlocks, useDeleteTimeBlock } from '@/hooks/useTimeBlocks'
import { TimeBlockSheet } from '@/components/master/TimeBlockSheet'
import { Ban, CalendarOff, Clock, Palmtree, Trash2, X } from 'lucide-react'
import type { ScheduleExceptionType } from '@/types/api'

const DAYS = [
  { key: 'MONDAY', label: 'Пн' },
  { key: 'TUESDAY', label: 'Вт' },
  { key: 'WEDNESDAY', label: 'Ср' },
  { key: 'THURSDAY', label: 'Чт' },
  { key: 'FRIDAY', label: 'Пт' },
  { key: 'SATURDAY', label: 'Сб' },
  { key: 'SUNDAY', label: 'Вс' },
]

const BUFFER_PRESETS = [0, 5, 10, 15, 30, 60]

type DaySchedule = { enabled: boolean; startTime: string; endTime: string }
type Schedule = Record<string, DaySchedule>

function defaultSchedule(): Schedule {
  return Object.fromEntries(
    DAYS.map(({ key }) => [key, { enabled: false, startTime: '09:00', endTime: '18:00' }])
  )
}

function todayStr() {
  return new Date().toISOString().split('T')[0]
}

function addDays(dateStr: string, n: number) {
  const d = new Date(dateStr + 'T00:00:00')
  d.setDate(d.getDate() + n)
  return d.toISOString().split('T')[0]
}

function formatDate(dateStr: string) {
  const d = new Date(dateStr + 'T00:00:00')
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })
}

function formatWeekday(dateStr: string) {
  const d = new Date(dateStr + 'T00:00:00')
  return d.toLocaleDateString('ru-RU', { weekday: 'short' })
}

export default function MasterSchedulePage() {
  const qc = useQueryClient()
  const [schedule, setSchedule] = useState<Schedule>(defaultSchedule())

  const { data: profile, isLoading } = useQuery({
    queryKey: ['master', 'me'],
    queryFn: () => mastersApi.getMyProfile().then((r) => r.data.data),
  })

  const [synced, setSynced] = useState(false)

  if (profile?.schedule && !synced) {
    setSynced(true)
    const next = defaultSchedule()
    for (const slot of profile.schedule) {
      next[slot.dayOfWeek] = {
        enabled: true,
        startTime: slot.startTime,
        endTime: slot.endTime,
      }
    }
    setSchedule(next)
  }

  const save = useMutation({
    mutationFn: () => {
      const slots = DAYS
        .filter(({ key }) => schedule[key].enabled)
        .map(({ key }) => ({
          dayOfWeek: key,
          startTime: schedule[key].startTime,
          endTime: schedule[key].endTime,
        }))
      return mastersApi.replaceSchedule(slots)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['master', 'me'] })
      toast.success('Расписание сохранено')
    },
    onError: () => toast.error('Ошибка сохранения'),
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
        mastersApi
          .updateProfile({
            displayName: profile.displayName,
            city: profile.city,
            bio: profile.bio ?? undefined,
            avatarUrl: profile.avatarUrl ?? undefined,
            cancellationWindowHours: profile.cancellationWindowHours,
            timezone: profile.timezone,
            bufferMinutes: val,
          })
          .then(() => {
            qc.invalidateQueries({ queryKey: ['master', 'me'] })
            toast.success('Перерыв сохранён')
          })
          .catch(() => toast.error('Ошибка сохранения'))
      }, 1500)
    },
    [profile, qc],
  )

  useEffect(() => () => { if (bufferTimer.current) clearTimeout(bufferTimer.current) }, [])

  function selectBuffer(val: number) {
    setBuffer(val)
    saveBuffer(val)
  }

  // ── Exceptions calendar ──

  const { data: exceptions = [] } = useScheduleExceptions()
  const upsertException = useUpsertScheduleException()
  const deleteException = useDeleteScheduleException()
  const [customHoursDate, setCustomHoursDate] = useState<string | null>(null)
  const [customStart, setCustomStart] = useState('10:00')
  const [customEnd, setCustomEnd] = useState('18:00')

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
      upsertException.mutate(
        { date: dateStr, type: 'DAY_OFF' as ScheduleExceptionType },
        { onError: () => toast.error('Ошибка сохранения') },
      )
    }
  }

  function openCustomHours(dateStr: string) {
    const existing = exceptionMap.get(dateStr)
    if (existing?.type === 'CUSTOM_HOURS') {
      setCustomStart(existing.startTime ?? '10:00')
      setCustomEnd(existing.endTime ?? '18:00')
    } else {
      setCustomStart('10:00')
      setCustomEnd('18:00')
    }
    setCustomHoursDate(dateStr)
  }

  function saveCustomHours() {
    if (!customHoursDate) return
    upsertException.mutate(
      {
        date: customHoursDate,
        type: 'CUSTOM_HOURS' as ScheduleExceptionType,
        startTime: customStart,
        endTime: customEnd,
      },
      {
        onSuccess: () => {
          setCustomHoursDate(null)
          toast.success('Особые часы сохранены')
        },
        onError: () => toast.error('Ошибка сохранения'),
      },
    )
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

  function formatBlockTime(iso: string) {
    return new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
  }

  // ── Render ──

  function toggle(key: string) {
    setSchedule((prev) => ({
      ...prev,
      [key]: { ...prev[key], enabled: !prev[key].enabled },
    }))
  }

  function setTime(key: string, field: 'startTime' | 'endTime', value: string) {
    setSchedule((prev) => ({
      ...prev,
      [key]: { ...prev[key], [field]: value },
    }))
  }

  if (isLoading) {
    return (
      <div className="space-y-4 max-w-md">
        <Skeleton className="h-8 w-40" />
        {Array.from({ length: 7 }).map((_, i) => <Skeleton key={i} className="h-14 w-full rounded-2xl" />)}
      </div>
    )
  }

  return (
    <div className="max-w-md space-y-8">
      {/* ── Weekly schedule ── */}
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">Расписание</h1>
          <p className="text-sm text-muted-foreground mt-1">Укажите рабочие дни и часы</p>
        </div>

        <div className="space-y-2">
          {DAYS.map(({ key, label }) => {
            const day = schedule[key]
            return (
              <div
                key={key}
                className={cn(
                  'rounded-2xl border p-4 transition-colors',
                  day.enabled ? 'bg-card' : 'bg-muted/30'
                )}
              >
                <div className="flex items-center gap-3">
                  <button
                    role="switch"
                    aria-checked={day.enabled}
                    aria-label={`Включить ${label}`}
                    onClick={() => toggle(key)}
                    onKeyDown={(e) => {
                      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggle(key) }
                    }}
                    className={cn(
                      'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors',
                      day.enabled ? 'bg-primary' : 'bg-muted-foreground/30'
                    )}
                  >
                    <span
                      className={cn(
                        'pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200',
                        day.enabled ? 'translate-x-5' : 'translate-x-0'
                      )}
                    />
                  </button>
                  <span className={cn('text-sm font-medium w-6', !day.enabled && 'text-muted-foreground')}>
                    {label}
                  </span>
                  {day.enabled && (
                    <div className="flex items-center gap-2 ml-auto">
                      <input
                        type="time"
                        value={day.startTime}
                        aria-label={`Начало рабочего дня, ${label}`}
                        onChange={(e) => setTime(key, 'startTime', e.target.value)}
                        className="rounded-lg border border-input bg-background px-2 h-11 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                      />
                      <span className="text-muted-foreground text-sm">—</span>
                      <input
                        type="time"
                        value={day.endTime}
                        aria-label={`Конец рабочего дня, ${label}`}
                        onChange={(e) => setTime(key, 'endTime', e.target.value)}
                        className="rounded-lg border border-input bg-background px-2 h-11 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                      />
                    </div>
                  )}
                  {!day.enabled && (
                    <span className="ml-auto text-xs text-muted-foreground">Выходной</span>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        <Button
          className="w-full rounded-2xl h-11 font-semibold"
          onClick={() => save.mutate()}
          disabled={save.isPending}
        >
          {save.isPending ? 'Сохраняем...' : 'Сохранить расписание'}
        </Button>
      </div>

      {/* ── Buffer ── */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Clock size={18} className="text-muted-foreground" />
          <h2 className="text-lg font-semibold">Перерыв между записями</h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Время на подготовку после каждого клиента
        </p>
        <div className="flex flex-wrap gap-2">
          {BUFFER_PRESETS.map((val) => (
            <button
              key={val}
              onClick={() => selectBuffer(val)}
              className={cn(
                'rounded-xl border px-4 py-2 text-sm font-medium transition-colors',
                buffer === val
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-card hover:bg-muted/50',
              )}
            >
              {val === 0 ? 'Без перерыва' : `${val} мин`}
            </button>
          ))}
        </div>
      </div>

      {/* ── Exception calendar ── */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <CalendarOff size={18} className="text-muted-foreground" />
          <h2 className="text-lg font-semibold">Выходные и особые дни</h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Нажмите — выходной. Долгое нажатие — особые часы.
        </p>
        <div className="overflow-x-auto -mx-1 px-1 sm:overflow-visible sm:mx-0 sm:px-0">
          <div className="grid grid-cols-7 gap-1 min-w-[280px]">
            {calendarDays.map((dateStr) => {
              const exc = exceptionMap.get(dateStr)
              const isDayOff = exc?.type === 'DAY_OFF'
              const isCustom = exc?.type === 'CUSTOM_HOURS'
              return (
                <button
                  key={dateStr}
                  onClick={() => toggleDayOff(dateStr)}
                  onContextMenu={(e) => { e.preventDefault(); openCustomHours(dateStr) }}
                  className={cn(
                    'flex flex-col items-center rounded-xl p-1 sm:p-1.5 text-[11px] sm:text-xs transition-colors border',
                    isDayOff && 'bg-destructive/10 border-destructive/30 line-through text-muted-foreground',
                    isCustom && 'bg-amber-500/10 border-amber-500/30 text-amber-700',
                    !exc && 'border-transparent hover:bg-muted/50',
                  )}
                  title={isDayOff ? 'Выходной' : isCustom ? `Особые часы: ${exc.startTime}–${exc.endTime}` : 'Рабочий день'}
                >
                  <span className="font-medium">{formatDate(dateStr)}</span>
                  <span className="hidden sm:inline text-[10px] text-muted-foreground">{formatWeekday(dateStr)}</span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Custom hours inline form */}
        {customHoursDate && (
          <div className="rounded-2xl border p-4 space-y-3 bg-card">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">
                Особые часы — {formatDate(customHoursDate)}
              </h3>
              <button onClick={() => setCustomHoursDate(null)} className="text-muted-foreground hover:text-foreground">
                <X size={16} />
              </button>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                type="time"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="rounded-lg border border-input bg-background px-2 h-10 text-base flex-1"
              />
              <span className="text-muted-foreground hidden sm:inline">—</span>
              <input
                type="time"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="rounded-lg border border-input bg-background px-2 h-10 text-base flex-1"
              />
            </div>
            <Button
              size="sm"
              className="w-full rounded-xl"
              onClick={saveCustomHours}
              disabled={upsertException.isPending}
            >
              Сохранить
            </Button>
          </div>
        )}
      </div>

      {/* ── Vacation ── */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Palmtree size={18} className="text-muted-foreground" />
          <h2 className="text-lg font-semibold">Отпуск</h2>
        </div>
        {profile?.onVacation ? (
          <div className="rounded-2xl border border-amber-500/30 bg-amber-50/50 dark:bg-amber-950/20 p-4 space-y-3">
            <p className="text-sm font-medium text-amber-700 dark:text-amber-400">
              Вы в отпуске до {profile.vacationEnd ? formatDate(profile.vacationEnd) : ''}
            </p>
            <Button
              variant="outline"
              size="sm"
              className="rounded-xl"
              onClick={clearVacation}
              disabled={setVacation.isPending}
            >
              Отменить отпуск
            </Button>
          </div>
        ) : (
          <div className="rounded-2xl border p-4 space-y-3 bg-card">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="flex-1 space-y-1">
                <label className="text-xs text-muted-foreground">С</label>
                <input
                  type="date"
                  value={vacStart}
                  min={todayStr()}
                  onChange={(e) => setVacStart(e.target.value)}
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-base"
                />
              </div>
              <div className="flex-1 space-y-1">
                <label className="text-xs text-muted-foreground">По</label>
                <input
                  type="date"
                  value={vacEnd}
                  min={vacStart || todayStr()}
                  onChange={(e) => setVacEnd(e.target.value)}
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-base"
                />
              </div>
            </div>
            <Button
              className="w-full rounded-xl"
              onClick={handleSetVacation}
              disabled={!vacStart || !vacEnd || setVacation.isPending}
            >
              {setVacation.isPending ? 'Сохраняем...' : 'Включить отпуск'}
            </Button>
          </div>
        )}
      </div>

      {/* ── Time blocks ── */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Ban size={18} className="text-muted-foreground" />
          <h2 className="text-lg font-semibold">Блокировка времени</h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Заблокируйте конкретные часы, когда вы недоступны (обед, личные дела)
        </p>

        {timeBlocks.length > 0 && (
          <div className="space-y-2">
            {timeBlocks.map((block) => (
              <div
                key={block.id}
                className="flex items-center justify-between rounded-2xl border bg-muted/30 p-3"
              >
                <div className="space-y-0.5">
                  <p className="text-sm font-medium">
                    {formatBlockTime(block.startsAt)} — {formatBlockTime(block.endsAt)}
                  </p>
                  {block.reason && (
                    <p className="text-xs text-muted-foreground">{block.reason}</p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    {new Date(block.startsAt).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}
                  </p>
                </div>
                <button
                  onClick={() => deleteTimeBlock.mutate(block.id)}
                  disabled={deleteTimeBlock.isPending}
                  className="text-muted-foreground hover:text-destructive transition-colors p-1"
                  aria-label="Удалить блокировку"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-7 gap-1">
          {calendarDays.map((dateStr) => (
            <button
              key={`block-${dateStr}`}
              onClick={() => openBlockSheet(dateStr)}
              className="flex flex-col items-center rounded-xl p-1.5 text-xs border border-transparent hover:bg-muted/50 transition-colors"
            >
              <span className="font-medium">{formatDate(dateStr)}</span>
              <span className="text-[10px] text-muted-foreground">{formatWeekday(dateStr)}</span>
            </button>
          ))}
        </div>
      </div>

      <TimeBlockSheet
        open={blockSheetOpen}
        onOpenChange={setBlockSheetOpen}
        date={blockDate}
      />
    </div>
  )
}
