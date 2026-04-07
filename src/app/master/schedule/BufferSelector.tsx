import { cn } from '@/lib/utils'
import { Section } from '@/components/master/MasterForm'
import { BUFFER_PRESETS } from './schedule-utils'

interface BufferSelectorProps {
  buffer: number
  onSelect: (val: number) => void
}

export function BufferSelector({ buffer, onSelect }: BufferSelectorProps) {
  return (
    <Section title="Перерыв между записями" description="Время на подготовку после каждого клиента">
      <div className="flex flex-wrap gap-2">
        {BUFFER_PRESETS.map((val) => (
          <button
            key={val}
            onClick={() => onSelect(val)}
            className={cn(
              'rounded-xl border px-4 py-2 text-sm font-medium transition-colors',
              buffer === val
                ? 'bg-primary text-primary-foreground border-primary'
                : 'bg-white border-border-rest hover:bg-surface-tinted',
            )}
          >
            {val === 0 ? 'Без перерыва' : `${val} мин`}
          </button>
        ))}
      </div>
    </Section>
  )
}
