'use client'

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { mastersApi } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

const DAYS = [
  { key: 'MONDAY', label: 'Пн' },
  { key: 'TUESDAY', label: 'Вт' },
  { key: 'WEDNESDAY', label: 'Ср' },
  { key: 'THURSDAY', label: 'Чт' },
  { key: 'FRIDAY', label: 'Пт' },
  { key: 'SATURDAY', label: 'Сб' },
  { key: 'SUNDAY', label: 'Вс' },
]

type DaySchedule = { enabled: boolean; startTime: string; endTime: string }
type Schedule = Record<string, DaySchedule>

function defaultSchedule(): Schedule {
  return Object.fromEntries(
    DAYS.map(({ key }) => [key, { enabled: false, startTime: '09:00', endTime: '18:00' }])
  )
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
    <div className="max-w-md space-y-6">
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
  )
}
