'use client'

import { useState, useEffect } from 'react'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'

import { ScheduleWeeklyEditor } from '@/app/master/schedule/ScheduleWeeklyEditor'
import { DAYS, defaultSchedule, applyHoursToSchedule, WEEKDAY_KEYS, type Schedule } from '@/app/master/schedule/schedule-utils'
import type { SalonMasterData, SalonMasterSchedulePayload } from '@/lib/api'

interface SalonMasterScheduleSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  master: SalonMasterData | null
  onSave: (slots: SalonMasterSchedulePayload[]) => void
  isPending: boolean
}

export function SalonMasterScheduleSheet({ open, onOpenChange, master, onSave, isPending }: SalonMasterScheduleSheetProps) {
  const [schedule, setSchedule] = useState<Schedule>(defaultSchedule)

  useEffect(() => {
    if (open && master) {
      const s = defaultSchedule()
      for (const slot of master.schedule) {
        s[slot.dayOfWeek] = { enabled: true, startTime: slot.startTime, endTime: slot.endTime }
      }
      // Hydrate the sheet's editable schedule on open from server data.
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sheet-open sync
      setSchedule(s)
    } else if (open) {
       
      setSchedule(defaultSchedule())
    }
  }, [open, master])

  function handleToggle(key: string) {
    // Wave 11a — `prev[key]` is `DaySchedule | undefined` under
    // `noUncheckedIndexedAccess`; defaultSchedule() seeds every DAYS.key,
    // and toggles only fire from the rendered list of DAYS keys.
    setSchedule((prev) => ({ ...prev, [key]: { ...prev[key]!, enabled: !prev[key]!.enabled } }))
  }

  function handleSetTime(key: string, field: 'startTime' | 'endTime', value: string) {
    setSchedule((prev) => ({ ...prev, [key]: { ...prev[key]!, [field]: value } }))
  }

  function handleApplyToAll(key: string) {
    setSchedule((prev) => applyHoursToSchedule(prev, key, DAYS.map((d) => d.key)))
  }

  function handleApplyToWeekdays(key: string) {
    setSchedule((prev) => applyHoursToSchedule(prev, key, WEEKDAY_KEYS))
  }

  function handleSave() {
    const slots: SalonMasterSchedulePayload[] = DAYS
      .filter(({ key }) => schedule[key]!.enabled)
      .map(({ key }) => ({
        dayOfWeek: key,
        startTime: schedule[key]!.startTime,
        endTime: schedule[key]!.endTime,
      }))
    onSave(slots)
  }

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title={`Расписание — ${master?.displayName ?? ''}`}
      context="salon-master-schedule"
    >
      <div className="space-y-4 px-1">
        <ScheduleWeeklyEditor
          schedule={schedule}
          onToggle={handleToggle}
          onSetTime={handleSetTime}
          onApplyToAll={handleApplyToAll}
          onApplyToWeekdays={handleApplyToWeekdays}
          onSave={handleSave}
          isSaving={isPending}
        />
      </div>
    </ResponsiveSheet>
  )
}
