import { Ban, Trash2 } from 'lucide-react'
import { formatDate, formatWeekday, formatBlockTime } from './schedule-utils'
import type { TimeBlock } from '@/types/api'

interface TimeBlocksSectionProps {
  timeBlocks: TimeBlock[]
  calendarDays: string[]
  onOpenSheet: (date: string) => void
  onDelete: (id: string) => void
  isDeleting: boolean
}

export function TimeBlocksSection({
  timeBlocks,
  calendarDays,
  onOpenSheet,
  onDelete,
  isDeleting,
}: TimeBlocksSectionProps) {
  return (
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
                onClick={() => onDelete(block.id)}
                disabled={isDeleting}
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
            onClick={() => onOpenSheet(dateStr)}
            className="flex flex-col items-center rounded-xl p-1.5 text-xs border border-transparent hover:bg-muted/50 transition-colors"
          >
            <span className="font-medium">{formatDate(dateStr)}</span>
            <span className="text-[10px] text-muted-foreground">{formatWeekday(dateStr)}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
