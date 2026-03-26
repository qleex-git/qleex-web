import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { DAYS, type Schedule } from './schedule-utils'

interface ScheduleWeeklyEditorProps {
  schedule: Schedule
  onToggle: (key: string) => void
  onSetTime: (key: string, field: 'startTime' | 'endTime', value: string) => void
  onSave: () => void
  isSaving: boolean
}

export function ScheduleWeeklyEditor({ schedule, onToggle, onSetTime, onSave, isSaving }: ScheduleWeeklyEditorProps) {
  return (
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
                  onClick={() => onToggle(key)}
                  onKeyDown={(e) => {
                    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); onToggle(key) }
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
                      onChange={(e) => onSetTime(key, 'startTime', e.target.value)}
                      className="rounded-lg border border-input bg-background px-2 h-11 text-sm focus:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    />
                    <span className="text-muted-foreground text-sm">—</span>
                    <input
                      type="time"
                      value={day.endTime}
                      aria-label={`Конец рабочего дня, ${label}`}
                      onChange={(e) => onSetTime(key, 'endTime', e.target.value)}
                      className="rounded-lg border border-input bg-background px-2 h-11 text-sm focus:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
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
        onClick={onSave}
        disabled={isSaving}
      >
        {isSaving ? 'Сохраняем...' : 'Сохранить расписание'}
      </Button>
    </div>
  )
}
