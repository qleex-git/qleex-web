import { describe, it, expect } from 'vitest'
import { regroupColumnsByResource } from '../salon-resource-grouping'
import type { SalonCalendarColumn, SalonResourceDto } from '@/lib/api'
import type { Booking } from '@/types/api'

function booking(id: string, salonResourceId: string | null, salonResourceName: string | null = null): Booking {
  return { id, salonResourceId, salonResourceName } as unknown as Booking
}

function masterColumn(
  salonMasterId: string | null,
  bookings: Booking[],
  schedule: SalonCalendarColumn['schedule'] = [],
): SalonCalendarColumn {
  return {
    salonMasterId,
    displayName: salonMasterId ?? 'Без мастера',
    avatarUrl: null,
    isUnassigned: salonMasterId == null,
    schedule,
    bookingCount: bookings.length,
    bookings,
  }
}

function resource(id: string, name: string, sortOrder: number, active = true, kind: SalonResourceDto['kind'] = 'ROOM'): SalonResourceDto {
  return { id, name, kind, sortOrder, active }
}

describe('regroupColumnsByResource', () => {
  it('distributes bookings into resource columns by salonResourceId', () => {
    const cols = [
      masterColumn('m1', [booking('b1', 'r1'), booking('b2', 'r2')]),
      masterColumn('m2', [booking('b3', 'r1')]),
    ]
    const resources = [resource('r1', 'Кабинет 1', 0), resource('r2', 'Кабинет 2', 1)]

    const { columns } = regroupColumnsByResource(cols, resources)

    const r1 = columns.find((c) => c.salonMasterId === 'r1')!
    const r2 = columns.find((c) => c.salonMasterId === 'r2')!
    expect(r1.bookings.map((b) => b.id).sort()).toEqual(['b1', 'b3'])
    expect(r1.bookingCount).toBe(2)
    expect(r2.bookings.map((b) => b.id)).toEqual(['b2'])
    expect(r1.displayName).toBe('Кабинет 1')
  })

  it('orders resource columns by sortOrder', () => {
    const cols = [masterColumn('m1', [booking('b1', 'rB'), booking('b2', 'rA')])]
    const resources = [resource('rA', 'A', 5), resource('rB', 'B', 1)]

    const { columns } = regroupColumnsByResource(cols, resources)

    expect(columns.map((c) => c.salonMasterId)).toEqual(['rB', 'rA'])
  })

  it('includes empty resource columns (no bookings today)', () => {
    const cols = [masterColumn('m1', [booking('b1', 'r1')])]
    const resources = [resource('r1', 'Кабинет 1', 0), resource('r2', 'Пустой', 1)]

    const { columns } = regroupColumnsByResource(cols, resources)

    const empty = columns.find((c) => c.salonMasterId === 'r2')!
    expect(empty).toBeDefined()
    expect(empty.bookings).toHaveLength(0)
  })

  it('adds a «Без ресурса» column for unassigned bookings only when present', () => {
    const withUnassigned = regroupColumnsByResource(
      [masterColumn('m1', [booking('b1', null), booking('b2', 'r1')])],
      [resource('r1', 'Кабинет 1', 0)],
    )
    const unassignedCol = withUnassigned.columns.find((c) => c.isUnassigned)!
    expect(unassignedCol).toBeDefined()
    expect(unassignedCol.salonMasterId).toBeNull()
    expect(unassignedCol.displayName).toBe('Без ресурса')
    expect(unassignedCol.bookings.map((b) => b.id)).toEqual(['b1'])
    expect(withUnassigned.unassignedCount).toBe(1)

    const none = regroupColumnsByResource(
      [masterColumn('m1', [booking('b2', 'r1')])],
      [resource('r1', 'Кабинет 1', 0)],
    )
    expect(none.columns.some((c) => c.isUnassigned)).toBe(false)
    expect(none.unassignedCount).toBe(0)
  })

  it('drops an inactive resource with no bookings but keeps one that still holds a booking', () => {
    const cols = [masterColumn('m1', [booking('b1', 'rInactiveUsed')])]
    const resources = [
      resource('rInactiveUsed', 'Старый занятый', 0, false),
      resource('rInactiveEmpty', 'Старый пустой', 1, false),
    ]

    const { columns } = regroupColumnsByResource(cols, resources)

    expect(columns.some((c) => c.salonMasterId === 'rInactiveUsed')).toBe(true)
    expect(columns.some((c) => c.salonMasterId === 'rInactiveEmpty')).toBe(false)
  })

  it('surfaces bookings whose resource is not in the resource list under a fallback column', () => {
    const cols = [masterColumn('m1', [booking('b1', 'ghost', 'Удалённый кабинет')])]
    const { columns } = regroupColumnsByResource(cols, [])

    const ghost = columns.find((c) => c.salonMasterId === 'ghost')!
    expect(ghost).toBeDefined()
    expect(ghost.displayName).toBe('Удалённый кабинет')
    expect(ghost.bookings.map((b) => b.id)).toEqual(['b1'])
  })

  it('gives resource columns the deduped union of master schedules', () => {
    const sched = [{ dayOfWeek: 'MONDAY', startTime: '09:00', endTime: '18:00' }]
    const cols = [
      masterColumn('m1', [booking('b1', 'r1')], sched),
      masterColumn('m2', [booking('b2', 'r1')], sched),
    ]
    const { columns } = regroupColumnsByResource(cols, [resource('r1', 'Кабинет 1', 0)])

    const r1 = columns.find((c) => c.salonMasterId === 'r1')!
    expect(r1.schedule).toHaveLength(1)
    expect(r1.schedule[0]).toEqual({ dayOfWeek: 'MONDAY', startTime: '09:00', endTime: '18:00' })
  })
})
