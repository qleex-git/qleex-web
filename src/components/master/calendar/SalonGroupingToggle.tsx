'use client'

import { Users, DoorOpen } from 'lucide-react'
import { cn } from '@/lib/utils'

export type SalonGrouping = 'master' | 'resource'

interface SalonGroupingToggleProps {
  value: SalonGrouping
  onChange: (value: SalonGrouping) => void
}

/**
 * Segmented control switching the salon calendar between grouping columns by
 * staff (Сотрудники) and by room/equipment (Ресурсы). Mirrors the segmented
 * style of CalendarViewToggle; 44px touch targets, semantic tokens only.
 */
export function SalonGroupingToggle({ value, onChange }: SalonGroupingToggleProps) {
  return (
    <div
      role="tablist"
      aria-label="Группировка календаря"
      className="inline-flex items-center gap-1 rounded-full bg-surface-tinted p-1"
    >
      <ToggleButton
        active={value === 'master'}
        onClick={() => onChange('master')}
        icon={<Users size={14} />}
        label="Сотрудники"
      />
      <ToggleButton
        active={value === 'resource'}
        onClick={() => onChange('resource')}
        icon={<DoorOpen size={14} />}
        label="Ресурсы"
      />
    </div>
  )
}

function ToggleButton({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean
  onClick: () => void
  icon: React.ReactNode
  label: string
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={cn(
        'inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition-colors',
        active
          ? 'bg-surface-base text-foreground shadow-sm'
          : 'text-text-secondary hover:text-foreground',
      )}
    >
      {icon}
      <span>{label}</span>
    </button>
  )
}
