'use client'

import { useState, useEffect } from 'react'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import { SegmentedControl, SegmentedControlItem } from '@/components/ui/segmented-control'

import { ScheduleWeeklyEditor } from '@/app/master/schedule/ScheduleWeeklyEditor'
import { CyclicScheduleEditor } from '@/app/master/schedule/CyclicScheduleEditor'
import { DAYS, defaultSchedule, applyHoursToSchedule, WEEKDAY_KEYS, type Schedule } from '@/app/master/schedule/schedule-utils'
import type { SalonMasterData, SalonMasterSchedulePayload } from '@/lib/api'
import type { ScheduleType, SetScheduleConfigDto } from '@/types/api'

interface SalonMasterScheduleSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  master: SalonMasterData | null
  onSave: (slots: SalonMasterSchedulePayload[]) => void
  /**
   * Explicit CYCLIC save (the «Сохранить сменный график» button). Closes the sheet on success.
   */
  onSaveScheduleConfig: (payload: SetScheduleConfigDto) => void
  /**
   * Silent CYCLIC→WEEKLY clear fired by the type toggle. Persists `scheduleType='WEEKLY'`
   * but MUST keep the sheet open so the owner can then edit the revealed weekly grid — a
   * modal can't mirror the individual master's full-page "toggle then edit in place" flow
   * unless the clear is separated from the sheet-closing save above.
   */
  onClearToWeekly: () => void
  isPending: boolean
  scheduleConfigPending: boolean
  /** Today as `yyyy-MM-dd` (ISO — CyclicScheduleEditor parses it; NOT `toDateString()`). */
  today: string
}

export function SalonMasterScheduleSheet({
  open,
  onOpenChange,
  master,
  onSave,
  onSaveScheduleConfig,
  onClearToWeekly,
  isPending,
  scheduleConfigPending,
  today,
}: SalonMasterScheduleSheetProps) {
  const [schedule, setSchedule] = useState<Schedule>(defaultSchedule)
  // «Тип графика» — mirrors the individual master editor (src/app/master/schedule/page.tsx):
  // CYCLIC only reveals its form; nothing is written until the rotation is filled and saved.
  // WEEKLY persists a clear ONLY when the stored type was CYCLIC (a WEEKLY→WEEKLY write is a no-op).
  const [scheduleType, setScheduleType] = useState<ScheduleType>('WEEKLY')

  useEffect(() => {
    if (open && master) {
      const s = defaultSchedule()
      for (const slot of master.schedule) {
        s[slot.dayOfWeek] = { enabled: true, startTime: slot.startTime, endTime: slot.endTime }
      }
      // Hydrate the sheet's editable schedule + type on open from server data.
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sheet-open sync
      setSchedule(s)
      setScheduleType(master.scheduleType === 'CYCLIC' ? 'CYCLIC' : 'WEEKLY')
    } else if (open) {

      setSchedule(defaultSchedule())

      setScheduleType('WEEKLY')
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

  function handleTypeChange(next: ScheduleType) {
    setScheduleType(next)
    // Persist the clear-to-weekly only when the STORED type was CYCLIC — a
    // no-op WEEKLY→WEEKLY write would just churn the server for nothing. Uses the
    // silent handler so the sheet stays open for the owner to edit the weekly grid.
    if (next === 'WEEKLY' && master?.scheduleType === 'CYCLIC') {
      onClearToWeekly()
    }
  }

  // Server returns cyclic times as `HH:mm:ss`; the editor works in `HH:mm`.
  const cyclicInitial = {
    cycleWorkDays: master?.cycleWorkDays,
    cycleOffDays: master?.cycleOffDays,
    cycleAnchorDate: master?.cycleAnchorDate,
    cycleStartTime: master?.cycleStartTime?.slice(0, 5),
    cycleEndTime: master?.cycleEndTime?.slice(0, 5),
    scheduleEffectiveFrom: master?.scheduleEffectiveFrom,
    scheduleEffectiveTo: master?.scheduleEffectiveTo,
  }

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title={`Расписание — ${master?.displayName ?? ''}`}
      context="salon-master-schedule"
    >
      <div className="space-y-4 px-1">
        <SegmentedControl
          aria-label="Тип графика"
          value={scheduleType}
          onValueChange={(v) => handleTypeChange(v as ScheduleType)}
          disabled={isPending || scheduleConfigPending}
        >
          <SegmentedControlItem value="WEEKLY">По дням недели</SegmentedControlItem>
          <SegmentedControlItem value="CYCLIC">Сменный график</SegmentedControlItem>
        </SegmentedControl>

        {scheduleType === 'WEEKLY' ? (
          <ScheduleWeeklyEditor
            schedule={schedule}
            onToggle={handleToggle}
            onSetTime={handleSetTime}
            onApplyToAll={handleApplyToAll}
            onApplyToWeekdays={handleApplyToWeekdays}
            onSave={handleSave}
            isSaving={isPending}
          />
        ) : (
          <CyclicScheduleEditor
            initial={cyclicInitial}
            today={today}
            onSave={onSaveScheduleConfig}
            isSaving={scheduleConfigPending}
          />
        )}
      </div>
    </ResponsiveSheet>
  )
}
