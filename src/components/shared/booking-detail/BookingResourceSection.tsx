'use client'

import { useSalonResources } from '@/hooks/useSalonResources'
import { useSetBookingResource } from '@/hooks/useSalonCalendarBookings'
import type { SalonResourceDto } from '@/lib/api'

interface BookingResourceSectionProps {
  bookingId: string
  currentSalonResourceId: string | null
  currentSalonResourceName: string | null
}

/**
 * Salon-owner control to set / clear the room or equipment a booking occupies.
 * A native <select> for the same in-drawer reasons as BookingAssignmentSection
 * (a Radix listbox portal fights the vaul drawer's gestures / scroll-lock).
 */
export function BookingResourceSection({
  bookingId,
  currentSalonResourceId,
  currentSalonResourceName,
}: BookingResourceSectionProps) {
  const { data: resources = [] } = useSalonResources()
  const setResource = useSetBookingResource()

  const activeResources = resources.filter((r: SalonResourceDto) => r.active)

  // Current resource missing from the active list (deleted / inactive) → read-only label.
  const currentIsInactive =
    currentSalonResourceId != null &&
    !activeResources.some((r: SalonResourceDto) => r.id === currentSalonResourceId)

  function handleChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const value = e.target.value
    const newId = value === '__none__' ? null : value
    if (newId === currentSalonResourceId) return
    setResource.mutate({ bookingId, salonResourceId: newId })
  }

  const selectValue = currentSalonResourceId ?? '__none__'

  // Nothing to manage when the salon has no resources and this booking has none.
  if (activeResources.length === 0 && !currentIsInactive) return null

  return (
    <div data-testid="booking-resource" className="space-y-1.5">
      {/* eslint-disable-next-line jsx-a11y/label-has-for */}
      <label htmlFor="resource-select" className="text-xs font-medium text-text-muted">Ресурс салона</label>

      {currentIsInactive ? (
        <p className="text-sm text-foreground/70">
          {currentSalonResourceName ?? 'Неактивный ресурс'} <span className="text-text-muted">(неактивен)</span>
        </p>
      ) : (
        <select
          id="resource-select"
          data-testid="resource-select"
          value={selectValue}
          onChange={handleChange}
          disabled={setResource.isPending}
          className="min-h-11 w-full rounded-lg border border-border-rest bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring disabled:opacity-50 appearance-none cursor-pointer"
        >
          <option value="__none__">Без ресурса</option>
          {activeResources.map((r: SalonResourceDto) => (
            <option key={r.id} value={r.id}>
              {r.name}{r.kind === 'EQUIPMENT' ? ' · оборудование' : ''}
            </option>
          ))}
        </select>
      )}
    </div>
  )
}
