'use client'

import { Button } from '@/components/ui/button'
import { Section, Field } from '@/components/master/MasterForm'
import { formatDate } from './schedule-utils'
import { useToday } from '@/hooks/useToday'
import { DatePicker } from './DatePicker'

// ── Vacation Section ──────────────────────────────────────────

interface VacationSectionProps {
  onVacation: boolean
  vacationEnd: string | undefined
  vacStart: string
  vacEnd: string
  onVacStartChange: (value: string) => void
  onVacEndChange: (value: string) => void
  onSetVacation: () => void
  onClearVacation: () => void
  isSaving: boolean
}

export function VacationSection({
  onVacation, vacationEnd, vacStart, vacEnd,
  onVacStartChange, onVacEndChange, onSetVacation, onClearVacation, isSaving,
}: VacationSectionProps) {
  // F15 — `useToday()` provides an SSR-safe + midnight-refreshed value so
  // the `min` bound on vacation date inputs stays correct across renders.
  // Falls back to undefined during the first render (no min constraint
  // before hydration completes), then snaps to today's ISO string.
  const todayDate = useToday()
  const today = todayDate?.toISOString().split('T')[0]

  return (
    <Section title="Отпуск" description="Клиенты не смогут записаться на период отпуска">
      {onVacation ? (
        <div className="rounded-xl border border-state-warning/30 bg-state-warning/10 p-4 space-y-3">
          <p className="text-sm font-medium text-state-warning">
            Вы в отпуске до {vacationEnd ? formatDate(vacationEnd) : ''}
          </p>
          <Button variant="outline" size="sm" className="rounded-xl" onClick={onClearVacation} disabled={isSaving}>
            Отменить отпуск
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-3">
            <Field label="С" className="flex-1">
              <DatePicker value={vacStart} min={today} onChange={onVacStartChange} />
            </Field>
            <Field label="По" className="flex-1">
              <DatePicker value={vacEnd} min={vacStart || today} onChange={onVacEndChange} />
            </Field>
          </div>
          <Button className="w-full rounded-xl" onClick={onSetVacation} disabled={!vacStart || !vacEnd || isSaving}>
            {isSaving ? 'Сохраняем...' : 'Включить отпуск'}
          </Button>
        </div>
      )}
    </Section>
  )
}
