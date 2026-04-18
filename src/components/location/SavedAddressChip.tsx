'use client'

import { Home, Briefcase, MapPin, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { PlaceLabel } from '@/lib/location/types'

interface SavedAddressChipProps {
  label: PlaceLabel | 'HOME' | 'WORK' | 'OTHER'
  title?: string
  address?: string
  onClick?: () => void
  onDelete?: () => void
  selected?: boolean
  className?: string
  variant?: 'chip' | 'row'
}

const ICONS: Record<string, React.ComponentType<{ size?: number; className?: string }>> = {
  HOME: Home,
  WORK: Briefcase,
  OTHER: MapPin,
}

const LABEL_TEXT: Record<string, string> = {
  HOME: 'Дом',
  WORK: 'Работа',
  OTHER: 'Другой',
}

/**
 * Quick-pick chip for saved Home / Work / Other addresses. Used in:
 * - LocationPicker step 1 (method chooser) — one row of chips above
 *   search/geolocate buttons.
 * - Client profile "Мои адреса" section — each chip has a delete X.
 * - Booking at-home flow — Home chip sits above the address input.
 */
export function SavedAddressChip({
  label,
  title,
  address,
  onClick,
  onDelete,
  selected,
  className,
  variant = 'chip',
}: SavedAddressChipProps) {
  const Icon = ICONS[label] ?? MapPin
  const text = title || LABEL_TEXT[label] || 'Адрес'

  if (variant === 'row') {
    return (
      <div
        className={cn(
          'flex items-center gap-3 rounded-xl border border-border-rest bg-white px-3 py-2.5',
          className,
        )}
      >
        <button
          type="button"
          onClick={onClick}
          disabled={!onClick}
          className="flex flex-1 items-center gap-3 text-left"
        >
          <Icon size={16} className="shrink-0 text-primary" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium text-foreground">{text}</p>
            {address && <p className="truncate text-[12px] text-text-muted">{address}</p>}
          </div>
        </button>
        {onDelete && (
          <button
            type="button"
            onClick={onDelete}
            aria-label={`Удалить ${text}`}
            className="shrink-0 rounded-full p-1 text-text-muted transition-colors hover:bg-surface-tinted hover:text-state-error"
          >
            <X size={14} />
          </button>
        )}
      </div>
    )
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-medium transition-colors',
        selected
          ? 'border-primary bg-primary/10 text-primary'
          : 'border-border-rest bg-white text-foreground hover:bg-surface-tinted',
        className,
      )}
    >
      <Icon size={12} className="shrink-0" />
      {text}
    </button>
  )
}
