import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { isAllowedPaymentUrl, usePayment } from '../usePayment'
import type { Booking } from '@/types/api'

// ─── isAllowedPaymentUrl ────────────────────────────────────────────────────

describe('isAllowedPaymentUrl', () => {
  it('allows yookassa.ru', () => {
    expect(isAllowedPaymentUrl('https://yookassa.ru/checkout/payments/abc')).toBe(true)
  })

  it('allows subdomains of yookassa.ru', () => {
    expect(isAllowedPaymentUrl('https://sub.yookassa.ru/pay')).toBe(true)
  })

  it('allows yoomoney.ru', () => {
    expect(isAllowedPaymentUrl('https://yoomoney.ru/api-pages/v2/payment-confirm/epl?orderId=abc')).toBe(true)
  })

  it('allows subdomains of yoomoney.ru', () => {
    expect(isAllowedPaymentUrl('https://api-pages.yoomoney.ru/pay')).toBe(true)
  })

  it('rejects http:// (not https)', () => {
    expect(isAllowedPaymentUrl('http://yookassa.ru/pay')).toBe(false)
  })

  it('rejects javascript: protocol', () => {
    expect(isAllowedPaymentUrl('javascript:alert(1)')).toBe(false)
  })

  it('rejects data: URI', () => {
    expect(isAllowedPaymentUrl('data:text/html,<h1>evil</h1>')).toBe(false)
  })

  it('rejects unknown domain', () => {
    expect(isAllowedPaymentUrl('https://evil.com/steal')).toBe(false)
  })

  it('rejects domain that contains yookassa.ru but is not a subdomain', () => {
    expect(isAllowedPaymentUrl('https://evil-yookassa.ru/pay')).toBe(false)
  })

  it('rejects empty string', () => {
    expect(isAllowedPaymentUrl('')).toBe(false)
  })

  // T-Bank domains
  it('allows securepay.tinkoff.ru', () => {
    expect(isAllowedPaymentUrl('https://securepay.tinkoff.ru/v2/Pay/12345')).toBe(true)
  })

  it('allows rest-api-test.tinkoff.ru (sandbox)', () => {
    expect(isAllowedPaymentUrl('https://rest-api-test.tinkoff.ru/v2/Pay/12345')).toBe(true)
  })

  it('rejects plain tinkoff.ru (not securepay subdomain)', () => {
    expect(isAllowedPaymentUrl('https://tinkoff.ru/pay')).toBe(false)
  })

  it('rejects evil-securepay.tinkoff.ru lookalike', () => {
    expect(isAllowedPaymentUrl('https://evil-securepay.tinkoff.ru/pay')).toBe(false)
  })
})

// ─── usePayment ─────────────────────────────────────────────────────────────

const PENDING_KEY = 'pendingPayment'

// Use proper UUID v4 format — required by UUID_REGEX in initPolling
const VALID_BOOKING_UUID = 'b1b1b1b1-b1b1-b1b1-b1b1-b1b1b1b1b1b1'
const VALID_NONCE_UUID   = 'a0a0a0a0-a0a0-a0a0-a0a0-a0a0a0a0a0a0'

function makeBooking(overrides: Partial<Booking> = {}): Booking {
  return {
    id: VALID_BOOKING_UUID,
    clientId: 'c1c1c1c1-c1c1-c1c1-c1c1-c1c1c1c1c1c1',
    masterId: 'm1m1m1m1-m1m1-m1m1-m1m1-m1m1m1m1m1m1',
    masterName: 'Анна',
    serviceId: 's1s1s1s1-s1s1-s1s1-s1s1-s1s1s1s1s1s1',
    serviceTitle: 'Маникюр',
    startsAt: '2099-06-01T10:00:00Z',
    endsAt: '2099-06-01T11:00:00Z',
    status: 'PENDING',
    lateCancellation: false,
    createdAt: '2024-01-01T00:00:00Z',
    master: { id: 'm1', displayName: 'Master', badges: [] },
    service: { id: 's1', title: 'Haircut', durationMinutes: 60, price: 2000 },
    cancellation: { canCancelFree: false, freeUntil: undefined, message: '' },
    hasReview: false,
    canReview: false,
    canCancel: true,
    canBookAgain: false,
    hasTip: false,
    canTip: false,
    canReschedule: false,
    reschedule: { canRescheduleFree: false, message: '' },
    autopayCompleted: false,
    requiresReconfirmation: false,
    ...overrides,
  }
}

describe('usePayment', () => {
  let originalLocation: Location
  let assignSpy: (url: string) => void

  beforeEach(() => {
    sessionStorage.clear()
    vi.clearAllMocks()

    // Mock window.location.href setter
    originalLocation = window.location
    assignSpy = vi.fn() as (url: string) => void
    Object.defineProperty(window, 'location', {
      value: { ...window.location, set href(url: string) { assignSpy(url) } },
      writable: true,
      configurable: true,
    })
  })

  afterEach(() => {
    Object.defineProperty(window, 'location', {
      value: originalLocation,
      writable: true,
      configurable: true,
    })
    sessionStorage.clear()
  })

  describe('redirectToPayment', () => {
    it('returns false and does not write sessionStorage when no url', () => {
      const { result } = renderHook(() => usePayment())
      const booking = makeBooking({ depositConfirmationUrl: undefined })
      let returned: boolean = true
      act(() => { returned = result.current.redirectToPayment(booking) })
      expect(returned).toBe(false)
      expect(sessionStorage.getItem(PENDING_KEY)).toBeNull()
      expect(assignSpy).not.toHaveBeenCalled()
    })

    it('returns false on second call (double-click guard)', () => {
      const { result } = renderHook(() => usePayment())
      const booking = makeBooking({ depositConfirmationUrl: 'https://yoomoney.ru/pay' })
      let first = false, second = true
      act(() => {
        first = result.current.redirectToPayment(booking)
        second = result.current.redirectToPayment(booking)
      })
      expect(first).toBe(true)
      expect(second).toBe(false)
      // location.href set only once — no double-redirect
      expect(assignSpy).toHaveBeenCalledTimes(1)
    })

    it('returns false and does not write sessionStorage for http url', () => {
      const { result } = renderHook(() => usePayment())
      const booking = makeBooking({ depositConfirmationUrl: 'http://yookassa.ru/pay' })
      let returned: boolean = true
      act(() => { returned = result.current.redirectToPayment(booking) })
      expect(returned).toBe(false)
      expect(sessionStorage.getItem(PENDING_KEY)).toBeNull()
    })

    it('returns false for disallowed domain', () => {
      const { result } = renderHook(() => usePayment())
      const booking = makeBooking({ depositConfirmationUrl: 'https://evil.com/steal' })
      let returned: boolean = true
      act(() => { returned = result.current.redirectToPayment(booking) })
      expect(returned).toBe(false)
      expect(sessionStorage.getItem(PENDING_KEY)).toBeNull()
    })

    it('writes sessionStorage with bookingId + createdAt + nonce and sets state=redirecting for valid url', () => {
      const { result } = renderHook(() => usePayment())
      const booking = makeBooking({ depositConfirmationUrl: 'https://yoomoney.ru/api-pages/v2/payment-confirm/epl?orderId=abc' })

      act(() => { result.current.redirectToPayment(booking) })

      expect(result.current.state).toBe('redirecting')
      const raw = sessionStorage.getItem(PENDING_KEY)
      expect(raw).not.toBeNull()
      const entry = JSON.parse(raw!)
      expect(entry.bookingId).toBe(VALID_BOOKING_UUID)
      expect(typeof entry.createdAt).toBe('number')
      expect(typeof entry.nonce).toBe('string')
      expect(entry.nonce.length).toBeGreaterThan(0)
      expect(assignSpy).toHaveBeenCalledWith('https://yoomoney.ru/api-pages/v2/payment-confirm/epl?orderId=abc')
    })
  })

  describe('initPolling', () => {
    it('returns null and stays idle when sessionStorage is empty', () => {
      const { result } = renderHook(() => usePayment())
      let id: string | null = 'not-null'
      act(() => { id = result.current.initPolling() })
      expect(id).toBeNull()
      expect(result.current.state).toBe('idle')
    })

    it('returns null and clears storage when TTL expired', () => {
      const expired = JSON.stringify({ bookingId: VALID_BOOKING_UUID, createdAt: Date.now() - 2 * 60 * 60 * 1000, nonce: VALID_NONCE_UUID })
      sessionStorage.setItem(PENDING_KEY, expired)
      const { result } = renderHook(() => usePayment())
      let id: string | null = 'not-null'
      act(() => { id = result.current.initPolling() })
      expect(id).toBeNull()
      expect(sessionStorage.getItem(PENDING_KEY)).toBeNull()
      expect(result.current.state).toBe('idle')
    })

    it('returns null when nonce is missing', () => {
      const noNonce = JSON.stringify({ bookingId: VALID_BOOKING_UUID, createdAt: Date.now() })
      sessionStorage.setItem(PENDING_KEY, noNonce)
      const { result } = renderHook(() => usePayment())
      let id: string | null = 'not-null'
      act(() => { id = result.current.initPolling() })
      expect(id).toBeNull()
    })

    it('returns null when bookingId is not a valid UUID', () => {
      const tampered = JSON.stringify({ bookingId: '../admin', createdAt: Date.now(), nonce: VALID_NONCE_UUID })
      sessionStorage.setItem(PENDING_KEY, tampered)
      const { result } = renderHook(() => usePayment())
      let id: string | null = 'not-null'
      act(() => { id = result.current.initPolling() })
      expect(id).toBeNull()
      expect(result.current.state).toBe('idle')
    })

    it('returns null when nonce is not a valid UUID', () => {
      const tampered = JSON.stringify({ bookingId: VALID_BOOKING_UUID, createdAt: Date.now(), nonce: 'not-a-uuid' })
      sessionStorage.setItem(PENDING_KEY, tampered)
      const { result } = renderHook(() => usePayment())
      let id: string | null = 'not-null'
      act(() => { id = result.current.initPolling() })
      expect(id).toBeNull()
      expect(result.current.state).toBe('idle')
    })

    it('returns bookingId, sets state=polling, and clears sessionStorage for valid entry', () => {
      const valid = JSON.stringify({ bookingId: VALID_BOOKING_UUID, createdAt: Date.now(), nonce: VALID_NONCE_UUID })
      sessionStorage.setItem(PENDING_KEY, valid)
      const { result } = renderHook(() => usePayment())
      let id: string | null = null
      act(() => { id = result.current.initPolling() })
      expect(id).toBe(VALID_BOOKING_UUID)
      expect(result.current.state).toBe('polling')
      expect(sessionStorage.getItem(PENDING_KEY)).toBeNull()
    })
  })

  describe('handlePollingResult', () => {
    it('sets state=success on CAPTURED', () => {
      const { result } = renderHook(() => usePayment())
      act(() => { result.current.handlePollingResult('CAPTURED') })
      expect(result.current.state).toBe('success')
    })

    it('sets state=success on AUTHORIZED (two-stage hold)', () => {
      const { result } = renderHook(() => usePayment())
      act(() => { result.current.handlePollingResult('AUTHORIZED') })
      expect(result.current.state).toBe('success')
    })

    it('sets state=failed on FAILED', () => {
      const { result } = renderHook(() => usePayment())
      act(() => { result.current.handlePollingResult('FAILED') })
      expect(result.current.state).toBe('failed')
    })

    it('sets state=failed on CANCELED', () => {
      const { result } = renderHook(() => usePayment())
      act(() => { result.current.handlePollingResult('CANCELED') })
      expect(result.current.state).toBe('failed')
    })

    it('does not change state on PENDING', () => {
      const { result } = renderHook(() => usePayment())
      act(() => { result.current.handlePollingResult('PENDING') })
      expect(result.current.state).toBe('idle')
    })

    it('does not change state on undefined', () => {
      const { result } = renderHook(() => usePayment())
      act(() => { result.current.handlePollingResult(undefined) })
      expect(result.current.state).toBe('idle')
    })
  })
})
