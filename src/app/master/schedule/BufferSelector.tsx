import { Clock } from 'lucide-react'
import { cn } from '@/lib/utils'
import { BUFFER_PRESETS } from './schedule-utils'

interface BufferSelectorProps {
  buffer: number
  onSelect: (val: number) => void
}

export function BufferSelector({ buffer, onSelect }: BufferSelectorProps) {
  return (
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
            onClick={() => onSelect(val)}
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
  )
}
