import { describe, it, expect } from 'vitest'
import { classifyAction, CATEGORY_LABEL } from '@/lib/audit-taxonomy'

describe('classifyAction — P0 coverage (D1: stop the "Прочее" fallthrough)', () => {
  // Events that previously matched no rule and silently fell into `other`/`medium`.
  const nowCovered: Array<[string, string]> = [
    // Client-facing booking lifecycle
    ['BOOKING_WALK_IN_CREATED', 'booking'],
    ['BOOKING_RESCHEDULED', 'booking'],
    ['BOOKING_MOVED', 'booking'],
    ['TIP_CREATED', 'booking'],
    ['PROMO_CODE_APPLIED', 'booking'],
    ['PROMO_CODE_RETURNED', 'booking'],
    ['AUTO_COMPLETED', 'booking'],
    // Master's client base
    ['CLIENT_MERGED', 'clients'],
    ['CLIENT_BASE_IMPORTED', 'clients'],
    ['CLIENT_VISITS_IMPORTED', 'clients'],
    ['CLIENT_PHONE_LOOKUP', 'clients'],
    ['CLIENT_NOTE_UPSERT', 'clients'],
    ['CLIENT_STUB_PROMOTED', 'clients'],
    ['PACKAGE_ISSUED', 'clients'],
    ['STUB_CLAIMED_AT_REGISTRATION', 'clients'],
    ['STUB_CLAIM_REJECTED', 'clients'],
    // Individual payment lifecycle
    ['PAYMENT_CAPTURED', 'payments'],
    ['PAYMENT_PARTIAL_CAPTURED', 'payments'],
    ['PAYMENT_VOIDED', 'payments'],
    ['PAYMENT_REFUND_FULL', 'payments'],
    ['AUTOPAY_SUCCEEDED', 'payments'],
    ['MASTER_INN_VERIFIED', 'payments'],
    // Salons / reviews / support
    ['SALON_ACTIVATED', 'moderation'],
    ['ADMIN_SALON_FORCE_PAUSED', 'moderation'],
    ['REVIEW_REPLY_CREATED', 'moderation'],
    ['REVIEW_PHOTO_DELETED', 'moderation'],
    ['TICKET_CREATED', 'support'],
    ['TICKET_STATUS_CHANGED', 'support'],
    ['TICKET_RATED', 'support'],
    // Financial export
    ['EARNINGS_EXPORT', 'read'],
  ]

  it.each(nowCovered)('%s → %s (not "other")', (action, expected) => {
    const { category } = classifyAction(action)
    expect(category).toBe(expected)
    expect(category).not.toBe('other')
  })

  it('the flagged walk-in example is now "Брони", not "Прочее"', () => {
    const c = classifyAction('BOOKING_WALK_IN_CREATED')
    expect(c.category).toBe('booking')
    expect(c.categoryLabel).toBe('Брони')
    expect(c.categoryLabel).not.toBe(CATEGORY_LABEL.other)
  })
})

describe('classifyAction — ordering traps must not regress', () => {
  const guards: Array<[string, string]> = [
    // CLIENT_ARRIVED is a booking event, not client-base — booking rule must win first.
    ['CLIENT_ARRIVED', 'booking'],
    // EMAIL_CAMPAIGN_REVIEW_* contains "REVIEW" but is the email subsystem — startsWith('REVIEW_') must not swallow it.
    ['EMAIL_CAMPAIGN_REVIEW_APPROVED', 'email'],
    ['EMAIL_CAMPAIGN_REVIEW_REJECTED', 'email'],
    // SAVED_ADDRESS_CREATED_FROM_BOOKING contains "BOOKING" but is an address event.
    ['SAVED_ADDRESS_CREATED_FROM_BOOKING', 'address'],
    // TICKET_STATUS_CHANGED contains "STATUS" but is not the CHANGE_USER_STATUS account action.
    ['CHANGE_USER_STATUS', 'account'],
    // Email account-change stays identity, not the email subsystem.
    ['EMAIL_CHANGE_REQUESTED', 'identity'],
    // A failed INN verification is still a security-flagged failure.
    ['MASTER_INN_VERIFY_FAILED', 'security'],
  ]

  it.each(guards)('%s → %s', (action, expected) => {
    expect(classifyAction(action).category).toBe(expected)
  })
})

describe('classifyAction — existing behaviour preserved', () => {
  const unchanged: Array<[string, string]> = [
    ['OTP_REQUESTED', 'auth'],
    ['OTP_VERIFY_FAILED', 'security'],
    ['SUSPICIOUS_PHONE_CHANGE_AFTER_PASSWORD', 'security'],
    ['STAFF_LOGIN', 'staff'],
    ['PAYOUT_CREATED', 'payments'],
    ['CARD_SET_DEFAULT', 'payments'],
    ['MASTER_PROFILE_ACTIVATED', 'moderation'],
    ['ADMIN_CANCEL_BOOKING', 'booking'],
    ['RECURRING_BOOKING_CREATED', 'booking'],
    ['SAVED_ADDRESS_CREATED', 'address'],
    ['VIEW_AUDIT_LOG', 'read'],
    ['LEGAL_ACCEPTED', 'account'],
  ]

  it.each(unchanged)('%s → %s', (action, expected) => {
    expect(classifyAction(action).category).toBe(expected)
  })

  it('severity is preserved for representative rules', () => {
    expect(classifyAction('PAYOUT_CREATED').severity).toBe('high')
    expect(classifyAction('PAYMENT_CAPTURED').severity).toBe('medium')
    expect(classifyAction('VIEW_AUDIT_LOG').severity).toBe('low')
    expect(classifyAction('SUSPICIOUS_PHONE_CHANGE_AFTER_PASSWORD').severity).toBe('critical')
  })

  it('genuinely unknown actions still fall back to other/medium', () => {
    const c = classifyAction('TOTALLY_UNKNOWN_EVENT_XYZ')
    expect(c.category).toBe('other')
    expect(c.severity).toBe('medium')
  })
})
