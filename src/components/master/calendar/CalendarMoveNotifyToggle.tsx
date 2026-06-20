'use client'

import { Bell, BellOff } from 'lucide-react'
import { Switch } from '@/components/ui/switch'

interface CalendarMoveNotifyToggleProps {
  checked: boolean
  onChange: (next: boolean) => void
}

/**
 * Compact "notify the client when I drag-move their booking" toggle for the solo
 * day view. The decision must be made BEFORE the drag commits (no mid-drag modal —
 * the move is optimistic + deferred-undo in B2), so a persistent header toggle is
 * the only UX that fits. Default ON lives in {@link useMoveNotifyPref}.
 */
export function CalendarMoveNotifyToggle({ checked, onChange }: CalendarMoveNotifyToggleProps) {
  return (
    <div className="flex items-center gap-1.5 select-none" title="Уведомлять клиента при переносе записи перетаскиванием">
      {checked
        ? <Bell size={14} className="text-primary" aria-hidden />
        : <BellOff size={14} className="text-text-muted" aria-hidden />}
      <span className="hidden text-[12px] font-medium text-text-muted sm:inline">Уведомлять</span>
      <Switch
        checked={checked}
        onCheckedChange={onChange}
        aria-label="Уведомлять клиента при переносе записи"
      />
    </div>
  )
}
