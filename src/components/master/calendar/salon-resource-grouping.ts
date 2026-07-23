import type { SalonCalendarColumn, SalonResourceDto } from '@/lib/api'
import type { Booking } from '@/types/api'

/**
 * Regroup the master-grouped salon calendar into resource-grouped columns.
 *
 * The salon calendar API returns columns grouped by salon master, each carrying
 * the day's bookings. Every `Booking` now also carries `salonResourceId`, so the
 * «Ресурсы» view is a pure client-side re-pivot of the SAME booking data — no
 * extra fetch. A booking lives in exactly one master column, so flattening never
 * duplicates.
 *
 * Output shape reuses `SalonCalendarColumn` so the existing day/week column
 * components render it unchanged: `salonMasterId` holds the RESOURCE id (the
 * column key / droppable id), `displayName` the resource name, `isUnassigned`
 * marks the «Без ресурса» column. Resources have no schedule of their own, so
 * every column inherits the union of the masters' schedules — that keeps the
 * non-working overlay and grid hours identical to the master view instead of
 * greying the whole column out.
 *
 * Columns: every active resource (ordered by `sortOrder`, incl. ones with no
 * bookings today) followed by a «Без ресурса» column when any booking is
 * unassigned. Inactive resources still get a column IF they hold a booking today
 * (so an in-flight booking is never hidden), otherwise they are dropped.
 */
export function regroupColumnsByResource(
  masterColumns: SalonCalendarColumn[],
  resources: SalonResourceDto[],
): { columns: SalonCalendarColumn[]; unassignedCount: number } {
  // Union of every master schedule → the resource columns' working hours.
  const sharedSchedule = dedupeSchedule(masterColumns.flatMap((c) => c.schedule))

  // Bucket every booking by its resource id (null → unassigned).
  const byResource = new Map<string, Booking[]>()
  const unassigned: Booking[] = []
  for (const col of masterColumns) {
    for (const b of col.bookings) {
      const rid = b.salonResourceId
      if (rid == null) {
        unassigned.push(b)
      } else {
        const bucket = byResource.get(rid)
        if (bucket) bucket.push(b)
        else byResource.set(rid, [b])
      }
    }
  }

  const orderedResources = [...resources].sort((a, b) => a.sortOrder - b.sortOrder)
  const seen = new Set<string>()
  const columns: SalonCalendarColumn[] = []

  for (const r of orderedResources) {
    // Skip an inactive resource that has no bookings today — no reason to show it.
    if (!r.active && !(byResource.get(r.id)?.length)) continue
    seen.add(r.id)
    const bookings = byResource.get(r.id) ?? []
    columns.push({
      salonMasterId: r.id,
      displayName: r.name,
      avatarUrl: null,
      isUnassigned: false,
      schedule: sharedSchedule,
      bookingCount: bookings.length,
      bookings,
    })
  }

  // A resource that was deleted after a booking was assigned to it: still surface
  // its bookings under a stable column so they are never silently dropped.
  for (const [rid, bookings] of byResource) {
    if (seen.has(rid)) continue
    columns.push({
      salonMasterId: rid,
      displayName: bookings[0]?.salonResourceName ?? 'Ресурс',
      avatarUrl: null,
      isUnassigned: false,
      schedule: sharedSchedule,
      bookingCount: bookings.length,
      bookings,
    })
  }

  if (unassigned.length > 0) {
    columns.push({
      salonMasterId: null,
      displayName: 'Без ресурса',
      avatarUrl: null,
      isUnassigned: true,
      schedule: sharedSchedule,
      bookingCount: unassigned.length,
      bookings: unassigned,
    })
  }

  return { columns, unassignedCount: unassigned.length }
}

function dedupeSchedule(
  schedule: { dayOfWeek: string; startTime: string; endTime: string }[],
): { dayOfWeek: string; startTime: string; endTime: string }[] {
  const seen = new Set<string>()
  const out: { dayOfWeek: string; startTime: string; endTime: string }[] = []
  for (const s of schedule) {
    const key = `${s.dayOfWeek}|${s.startTime}|${s.endTime}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push(s)
  }
  return out
}
