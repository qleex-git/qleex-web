// F10 — ApiError shape + PII scrubbing contract.
//
// The axios interceptor that throws this is integration-tested separately
// (would need a server fixture), but the pure helpers + class shape are
// pinned here so a regression in `scrubPiiFromMessage` or `isApiError`
// shows up as a unit failure rather than a silent data-exposure bug.

import { describe, it, expect } from 'vitest'
import { ApiError, extractErrorCode, isApiError, scrubPiiFromMessage } from '../api-error'

describe('ApiError', () => {
  it('exposes message, errorCode, status from constructor opts', () => {
    const err = new ApiError({
      message: 'Booking conflict',
      errorCode: 'BOOKING_CONFLICT',
      status: 409,
    })
    expect(err.message).toBe('Booking conflict')
    expect(err.errorCode).toBe('BOOKING_CONFLICT')
    expect(err.status).toBe(409)
    expect(err.name).toBe('ApiError')
  })

  it('defaults message to "API error" when constructor opts omit it', () => {
    // F10 — fallback prevents an inscrutable empty Error.message
    // bubbling up to the UI when the backend envelope is malformed.
    const err = new ApiError({})
    expect(err.message).toBe('API error')
  })

  it('isApiError() positively identifies instances', () => {
    expect(isApiError(new ApiError({}))).toBe(true)
    expect(isApiError(new Error('regular'))).toBe(false)
    expect(isApiError(null)).toBe(false)
    expect(isApiError({ message: 'looks similar' })).toBe(false)
  })
})

describe('scrubPiiFromMessage (defence-in-depth for backend PII leaks)', () => {
  it('returns empty string for null / undefined / empty', () => {
    expect(scrubPiiFromMessage(null)).toBe('')
    expect(scrubPiiFromMessage(undefined)).toBe('')
    expect(scrubPiiFromMessage('')).toBe('')
  })

  it('redacts email addresses in the message body', () => {
    expect(scrubPiiFromMessage('User anna@example.com not found'))
      .toBe('User [email] not found')
  })

  it('redacts RU mobile phone shapes', () => {
    expect(scrubPiiFromMessage('Code sent to +7 (916) 123-45-67'))
      .toBe('Code sent to [phone]')
    expect(scrubPiiFromMessage('Code sent to 89161234567'))
      .toBe('Code sent to [phone]')
  })

  it('leaves regular product copy alone', () => {
    expect(scrubPiiFromMessage('Promo code expired'))
      .toBe('Promo code expired')
  })

  it('flows through the ApiError constructor', () => {
    const err = new ApiError({ message: 'No user with anna@x.com' })
    expect(err.message).toBe('No user with [email]')
  })
})

describe('extractErrorCode — unified error-code lookup across guard ON/OFF', () => {
  it('returns errorCode from ApiError (envelope-guard-ON path)', () => {
    const err = new ApiError({ errorCode: 'BOOKING_CONFLICT' })
    expect(extractErrorCode(err)).toBe('BOOKING_CONFLICT')
  })

  it('returns errorCode from AxiosError shape (envelope-guard-OFF or 4xx/5xx)', () => {
    // Simulate the AxiosError surface a `try/catch (err)` block sees
    // without importing axios into the unit-test bundle.
    const axiosLike = {
      response: { data: { errorCode: 'EMAIL_REQUIRED_FOR_BOOKING' } },
    }
    expect(extractErrorCode(axiosLike)).toBe('EMAIL_REQUIRED_FOR_BOOKING')
  })

  it('returns undefined for ApiError with no errorCode', () => {
    expect(extractErrorCode(new ApiError({}))).toBeUndefined()
  })

  it('returns undefined for arbitrary thrown values', () => {
    expect(extractErrorCode(new Error('regular'))).toBeUndefined()
    expect(extractErrorCode(null)).toBeUndefined()
    expect(extractErrorCode(undefined)).toBeUndefined()
    expect(extractErrorCode('string')).toBeUndefined()
    expect(extractErrorCode({ response: {} })).toBeUndefined()
    expect(extractErrorCode({ response: { data: { errorCode: 42 } } })).toBeUndefined()
  })
})
