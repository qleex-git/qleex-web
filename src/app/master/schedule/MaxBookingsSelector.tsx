import { cn } from '@/lib/utils'
import { Section } from '@/components/master/MasterForm'
import { MAX_BOOKINGS_PRESETS } from './schedule-utils'

interface MaxBookingsSelectorProps {
  /** Current cap; 0 = «Без лимита» (the backend stores NULL). */
  value: number
  onSelect: (val: number) => void
}

/** feature #13 — anti-burnout daily booking cap. Individual masters only (the parent gates it). */
export function MaxBookingsSelector({ value, onSelect }: MaxBookingsSelectorProps) {
  return (
    <Section
      title="Максимум записей в день"
      description="Защита от выгорания — когда лимит достигнут, день перестаёт показывать свободные слоты"
    >
      <div className="flex flex-wrap gap-2">
        {MAX_BOOKINGS_PRESETS.map((val) => (
          <button
            key={val}
            type="button"
            onClick={() => onSelect(val)}
            className={cn(
              'rounded-xl border px-4 py-2 text-sm font-medium transition-colors',
              value === val
                ? 'bg-primary text-primary-foreground border-primary'
                : 'bg-white border-border-rest hover:bg-surface-tinted',
            )}
          >
            {val === 0 ? 'Без лимита' : `${val}`}
          </button>
        ))}
      </div>
    </Section>
  )
}
