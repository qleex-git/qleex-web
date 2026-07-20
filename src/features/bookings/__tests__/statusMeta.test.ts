import { describe, it, expect } from 'vitest'
import { getMasterActions, ACTIVE_STATUSES, BOOKING_STATUS_META, getBookingStatusMeta } from '../statusMeta'

describe('getMasterActions', () => {
  it('PENDING → confirm + cancel', () => {
    expect(getMasterActions('PENDING')).toEqual(['confirm', 'cancel'])
  })

  it('CONFIRMED → arrive + noShow + cancel', () => {
    expect(getMasterActions('CONFIRMED')).toEqual(['arrive', 'noShow', 'cancel'])
  })

  it('CLIENT_ARRIVED → complete only', () => {
    expect(getMasterActions('CLIENT_ARRIVED')).toEqual(['complete'])
  })

  it('COMPLETED → no actions', () => {
    expect(getMasterActions('COMPLETED')).toEqual([])
  })

  it('CANCELLED → no actions', () => {
    expect(getMasterActions('CANCELLED')).toEqual([])
  })

  it('NO_SHOW → no actions', () => {
    expect(getMasterActions('NO_SHOW')).toEqual([])
  })
})

describe('ACTIVE_STATUSES', () => {
  it('includes PENDING, CONFIRMED, CLIENT_ARRIVED', () => {
    expect(ACTIVE_STATUSES).toEqual(['PENDING', 'CONFIRMED', 'CLIENT_ARRIVED'])
  })
})

describe('BOOKING_STATUS_META', () => {
  it('has CLIENT_ARRIVED entry', () => {
    expect(BOOKING_STATUS_META.CLIENT_ARRIVED.label).toBe('Клиент на месте')
    expect(BOOKING_STATUS_META.CLIENT_ARRIVED.shortLabel).toBe('На месте')
  })

  it('all statuses have required fields', () => {
    for (const [, meta] of Object.entries(BOOKING_STATUS_META)) {
      expect(meta.label).toBeTruthy()
      expect(meta.shortLabel).toBeTruthy()
      expect(meta.variant).toBeTruthy()
      expect(meta.colorClass).toBeTruthy()
    }
  })
})

describe('getBookingStatusMeta', () => {
  it('returns meta for known status', () => {
    expect(getBookingStatusMeta('PENDING').shortLabel).toBe('Ожидает')
    expect(getBookingStatusMeta('CONFIRMED').variant).toBe('default')
  })

  it('returns fallback with raw label for unknown status', () => {
    const meta = getBookingStatusMeta('FUTURE_STATUS')
    expect(meta.label).toBe('FUTURE_STATUS')
    expect(meta.shortLabel).toBe('FUTURE_STATUS')
    expect(meta.variant).toBe('outline')
    expect(meta.colorClass).toBe('bg-surface-tinted text-text-muted')
  })
})
