'use client'

import { ChevronLeft } from 'lucide-react'

/**
 * Phase C4.3 — extracted from LocationPicker 613-LoC monolith.
 *
 * Step-header bar shared by ChooseMethod / Search / Map / Confirm
 * steps of the location-picker flow. Renders the back-arrow + title.
 */
export function StepHeader({ title, onBack }: { title: string; onBack?: () => void }) {
  return (
    <div className="flex items-center gap-2">
      {onBack && (
        <button type="button" onClick={onBack} className="rounded-full p-1.5 text-text-muted hover:bg-surface-tinted">
          <ChevronLeft size={16} />
        </button>
      )}
      <h3 className="text-[14px] font-semibold text-foreground">{title}</h3>
    </div>
  )
}
