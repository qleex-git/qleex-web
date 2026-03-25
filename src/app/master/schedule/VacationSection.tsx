import { Button } from '@/components/ui/button'
import { Palmtree } from 'lucide-react'
import { formatDate, todayStr } from './schedule-utils'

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
  onVacation,
  vacationEnd,
  vacStart,
  vacEnd,
  onVacStartChange,
  onVacEndChange,
  onSetVacation,
  onClearVacation,
  isSaving,
}: VacationSectionProps) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Palmtree size={18} className="text-muted-foreground" />
        <h2 className="text-lg font-semibold">Отпуск</h2>
      </div>
      {onVacation ? (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-50/50 dark:bg-amber-950/20 p-4 space-y-3">
          <p className="text-sm font-medium text-amber-700 dark:text-amber-400">
            Вы в отпуске до {vacationEnd ? formatDate(vacationEnd) : ''}
          </p>
          <Button
            variant="outline"
            size="sm"
            className="rounded-xl"
            onClick={onClearVacation}
            disabled={isSaving}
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
                onChange={(e) => onVacStartChange(e.target.value)}
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-base"
              />
            </div>
            <div className="flex-1 space-y-1">
              <label className="text-xs text-muted-foreground">По</label>
              <input
                type="date"
                value={vacEnd}
                min={vacStart || todayStr()}
                onChange={(e) => onVacEndChange(e.target.value)}
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-base"
              />
            </div>
          </div>
          <Button
            className="w-full rounded-xl"
            onClick={onSetVacation}
            disabled={!vacStart || !vacEnd || isSaving}
          >
            {isSaving ? 'Сохраняем...' : 'Включить отпуск'}
          </Button>
        </div>
      )}
    </div>
  )
}
