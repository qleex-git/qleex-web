'use client'

import { useSalonMasters } from '@/hooks/useSalonMasters'
import { useAssignSalonMaster } from '@/hooks/useSalonCalendarBookings'
import { Loader2 } from 'lucide-react'
import type { SalonMasterData } from '@/lib/api'

interface BookingAssignmentSectionProps {
  bookingId: string
  currentSalonMasterId: string | null
  currentSalonMasterName: string | null
}

export function BookingAssignmentSection({
  bookingId,
  currentSalonMasterId,
  currentSalonMasterName,
}: BookingAssignmentSectionProps) {
  const { data: masters = [] } = useSalonMasters()
  const assign = useAssignSalonMaster()

  const activeMasters = masters.filter(() => true) // all from API are active

  // If current master is not in list (inactive/deleted), show read-only
  const currentIsInactive = currentSalonMasterId != null && !activeMasters.some(
    (m: SalonMasterData) => m.id === currentSalonMasterId,
  )

  function handleChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const value = e.target.value
    const newId = value === '__unassigned__' ? null : value
    if (newId === currentSalonMasterId) return
    assign.mutate({ bookingId, salonMasterId: newId })
  }

  const selectValue = currentSalonMasterId ?? '__unassigned__'

  return (
    <div data-testid="booking-assignment" className="space-y-1.5">
      {/* eslint-disable-next-line jsx-a11y/label-has-for */}
      <label htmlFor="assignment-select" className="text-xs font-medium text-text-muted">Мастер салона</label>

      {currentIsInactive ? (
        <p className="text-sm text-foreground/70">
          {currentSalonMasterName ?? 'Неактивный мастер'} <span className="text-text-muted">(неактивен)</span>
        </p>
      ) : (
        <div className="relative">
          {/*
            Deliberately a native <select>, NOT the ui/select primitive.
            This section only ever renders inside BookingDetailSheet →
            ResponsiveSheet, which below 768px is BottomSheet — a vaul Drawer.
            ResponsiveSheet never passes `dragFromHandleOnly`, so the sheet body
            is drag-eligible, and a Radix listbox would add a second portal on
            top of the drawer's: the open gesture can read as drag-to-dismiss,
            the drawer's scroll-lock can freeze the listbox on iOS Safari, and a
            tap on an item can land as an outside-click on the drawer overlay.
            Same reasoning as the other in-sheet selects across the repo.
          */}
          <select
            id="assignment-select"
            data-testid="assignment-select"
            value={selectValue}
            onChange={handleChange}
            disabled={assign.isPending}
            className="min-h-11 w-full rounded-lg border border-border-rest bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring disabled:opacity-50 appearance-none cursor-pointer"
          >
            <option value="__unassigned__">Не назначен</option>
            {activeMasters.map((m: SalonMasterData) => (
              <option key={m.id} value={m.id}>
                {m.displayName}
              </option>
            ))}
          </select>
          {assign.isPending && (
            <Loader2 size={14} className="absolute right-8 top-1/2 -translate-y-1/2 animate-spin text-muted-foreground" />
          )}
        </div>
      )}
    </div>
  )
}
