import { describe, it, expect, beforeEach } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useBookingLock, applyPendingPatches } from '../useBookingLock'
import type { Booking } from '@/types/api'

function makeBooking(id: string, status: Booking['status'] = 'PENDING'): Booking {
  return { id, status } as unknown as Booking
}

describe('useBookingLock', () => {
  beforeEach(() => {
    // Clear module-level state between tests
    const { result } = renderHook(() => useBookingLock())
    result.current.unlock('a')
    result.current.unlock('b')
    result.current.unlock('c')
  })

  it('isLocked returns false for unlocked id', () => {
    const { result } = renderHook(() => useBookingLock())
    expect(result.current.isLocked('x')).toBe(false)
  })

  it('lock + isLocked + getAction', () => {
    const { result } = renderHook(() => useBookingLock())
    result.current.lock('a', 'cancel', { status: 'CANCELLED' })
    expect(result.current.isLocked('a')).toBe(true)
    expect(result.current.getAction('a')).toBe('cancel')
  })

  it('unlock removes lock and patch', () => {
    const { result } = renderHook(() => useBookingLock())
    result.current.lock('a', 'confirm', { status: 'CONFIRMED' })
    result.current.unlock('a')
    expect(result.current.isLocked('a')).toBe(false)
    expect(result.current.getAction('a')).toBeUndefined()
  })

  it('multiple locks are independent', () => {
    const { result } = renderHook(() => useBookingLock())
    result.current.lock('a', 'cancel', { status: 'CANCELLED' })
    result.current.lock('b', 'complete', { status: 'COMPLETED' })
    expect(result.current.getAction('a')).toBe('cancel')
    expect(result.current.getAction('b')).toBe('complete')
    result.current.unlock('a')
    expect(result.current.isLocked('a')).toBe(false)
    expect(result.current.isLocked('b')).toBe(true)
  })
})

describe('applyPendingPatches', () => {
  beforeEach(() => {
    const { result } = renderHook(() => useBookingLock())
    result.current.unlock('b1')
    result.current.unlock('b2')
  })

  it('returns input unchanged when no pending patches', () => {
    const bookings = [makeBooking('b1'), makeBooking('b2')]
    expect(applyPendingPatches(bookings)).toEqual(bookings)
  })

  it('applies pending patch over server data', () => {
    const { result } = renderHook(() => useBookingLock())
    result.current.lock('b1', 'cancel', { status: 'CANCELLED' })

    const bookings = [makeBooking('b1', 'PENDING'), makeBooking('b2', 'PENDING')]
    const patched = applyPendingPatches(bookings)

    expect(patched[0]!.status).toBe('CANCELLED')
    expect(patched[1]!.status).toBe('PENDING')
  })

  it('leaves bookings without patches untouched', () => {
    const { result } = renderHook(() => useBookingLock())
    result.current.lock('b2', 'confirm', { status: 'CONFIRMED' })

    const bookings = [makeBooking('b1', 'PENDING'), makeBooking('b2', 'PENDING')]
    const patched = applyPendingPatches(bookings)

    expect(patched[0]!.status).toBe('PENDING')
    expect(patched[1]!.status).toBe('CONFIRMED')
  })
})
