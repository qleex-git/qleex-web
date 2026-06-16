import { describe, it, expect } from 'vitest'
import {
  hasPermission,
  canAccessAdmin,
  canAccessSupport,
  canAccessMaster,
  canChangeUserRole,
  canChangeUserStatus,
  canChangePlatformFee,
  canModeratePortfolio,
  canViewAudit,
  canViewAnalytics,
  canToggleFeatured,
} from '../permissions'

describe('hasPermission', () => {
  it('CLIENT has no permissions', () => {
    expect(hasPermission('CLIENT', 'VIEW_USERS')).toBe(false)
    expect(hasPermission('CLIENT', 'VIEW_ANALYTICS')).toBe(false)
  })

  it('MASTER has no permissions', () => {
    expect(hasPermission('MASTER', 'VIEW_USERS')).toBe(false)
    expect(hasPermission('MASTER', 'VIEW_AUDIT_LOG')).toBe(false)
  })

  it('SUPPORT can view users but not force capture', () => {
    expect(hasPermission('SUPPORT', 'VIEW_USERS')).toBe(true)
    expect(hasPermission('SUPPORT', 'FORCE_CAPTURE')).toBe(false)
  })

  it('SUPPORT cannot change user role or status', () => {
    expect(hasPermission('SUPPORT', 'CHANGE_USER_ROLE')).toBe(false)
    expect(hasPermission('SUPPORT', 'CHANGE_USER_STATUS')).toBe(false)
  })

  it('SUPPORT cannot view analytics or audit', () => {
    expect(hasPermission('SUPPORT', 'VIEW_ANALYTICS')).toBe(false)
    expect(hasPermission('SUPPORT', 'VIEW_AUDIT_LOG')).toBe(false)
  })

  it('FINANCE can force capture and view stuck payments', () => {
    expect(hasPermission('FINANCE', 'FORCE_CAPTURE')).toBe(true)
    expect(hasPermission('FINANCE', 'VIEW_STUCK_PAYMENTS')).toBe(true)
  })

  it('FINANCE cannot view analytics', () => {
    expect(hasPermission('FINANCE', 'VIEW_ANALYTICS')).toBe(false)
  })

  it('FINANCE cannot view audit log', () => {
    expect(hasPermission('FINANCE', 'VIEW_AUDIT_LOG')).toBe(false)
  })

  it('ADMIN cannot change user role', () => {
    expect(hasPermission('ADMIN', 'CHANGE_USER_ROLE')).toBe(false)
  })

  it('ADMIN can change user status', () => {
    expect(hasPermission('ADMIN', 'CHANGE_USER_STATUS')).toBe(true)
  })

  it('ADMIN can view analytics and audit', () => {
    expect(hasPermission('ADMIN', 'VIEW_ANALYTICS')).toBe(true)
    expect(hasPermission('ADMIN', 'VIEW_AUDIT_LOG')).toBe(true)
  })

  it('ADMIN can manage email campaigns (V56)', () => {
    expect(hasPermission('ADMIN', 'MANAGE_EMAIL_CAMPAIGNS')).toBe(true)
  })

  it('SUPPORT cannot manage email campaigns', () => {
    expect(hasPermission('SUPPORT', 'MANAGE_EMAIL_CAMPAIGNS')).toBe(false)
  })

  it('FINANCE cannot manage email campaigns', () => {
    expect(hasPermission('FINANCE', 'MANAGE_EMAIL_CAMPAIGNS')).toBe(false)
  })

  it('SUPER_ADMIN has all permissions', () => {
    const allPerms = [
      'VIEW_USERS', 'CHANGE_USER_ROLE', 'CHANGE_USER_STATUS',
      'CHANGE_PLATFORM_FEE', 'TOGGLE_FEATURED', 'MODERATE_PORTFOLIO',
      'VIEW_BOOKINGS_ADMIN', 'VIEW_ANALYTICS',
      'VIEW_AUDIT_LOG', 'VIEW_PLATFORM_STATS',
      'VIEW_TICKETS', 'REPLY_TICKET', 'CHANGE_TICKET_STATUS',
      'VIEW_PAYMENTS', 'FORCE_CAPTURE', 'FORCE_CANCEL', 'VIEW_STUCK_PAYMENTS',
      'VIEW_PAYOUTS', 'RETRY_PAYOUT', 'VERIFY_PAYOUT_SETTINGS', 'REJECT_PAYOUT_SETTINGS', 'VIEW_PAYOUT_STATS',
      'MANAGE_EMAIL_CAMPAIGNS',
    ] as const
    for (const perm of allPerms) {
      expect(hasPermission('SUPER_ADMIN', perm)).toBe(true)
    }
  })
})

describe('convenience helpers', () => {
  // Strict surface isolation (cross-surface session-bleed fix): the admin and
  // support subdomains admit DIFFERENT role sets — they are NOT both "any staff".
  it('canAccessAdmin → ADMIN, FINANCE, SUPER_ADMIN only', () => {
    expect(canAccessAdmin('ADMIN')).toBe(true)
    expect(canAccessAdmin('FINANCE')).toBe(true)
    expect(canAccessAdmin('SUPER_ADMIN')).toBe(true)
    // SUPPORT belongs on support.qleex.com, NOT admin.qleex.com.
    expect(canAccessAdmin('SUPPORT')).toBe(false)
  })

  it('canAccessAdmin returns false for non-staff', () => {
    expect(canAccessAdmin('CLIENT')).toBe(false)
    expect(canAccessAdmin('MASTER')).toBe(false)
  })

  it('canAccessSupport → SUPPORT, SUPER_ADMIN only', () => {
    expect(canAccessSupport('SUPPORT')).toBe(true)
    expect(canAccessSupport('SUPER_ADMIN')).toBe(true)
    // ADMIN / FINANCE belong on admin.qleex.com, NOT support.qleex.com.
    expect(canAccessSupport('ADMIN')).toBe(false)
    expect(canAccessSupport('FINANCE')).toBe(false)
  })

  it('canAccessSupport returns false for non-staff', () => {
    expect(canAccessSupport('CLIENT')).toBe(false)
    expect(canAccessSupport('MASTER')).toBe(false)
  })

  it('canAccessMaster → MASTER only (no staff role may enter the master cabinet)', () => {
    expect(canAccessMaster('MASTER')).toBe(true)
    expect(canAccessMaster('ADMIN')).toBe(false)
    expect(canAccessMaster('SUPER_ADMIN')).toBe(false)
    expect(canAccessMaster('SUPPORT')).toBe(false)
    expect(canAccessMaster('CLIENT')).toBe(false)
  })

  it('canChangeUserRole only for SUPER_ADMIN', () => {
    expect(canChangeUserRole('SUPER_ADMIN')).toBe(true)
    expect(canChangeUserRole('ADMIN')).toBe(false)
    expect(canChangeUserRole('SUPPORT')).toBe(false)
  })

  it('canChangeUserStatus for ADMIN and SUPER_ADMIN', () => {
    expect(canChangeUserStatus('ADMIN')).toBe(true)
    expect(canChangeUserStatus('SUPER_ADMIN')).toBe(true)
    expect(canChangeUserStatus('SUPPORT')).toBe(false)
  })

  it('canChangePlatformFee for FINANCE, ADMIN, SUPER_ADMIN', () => {
    expect(canChangePlatformFee('FINANCE')).toBe(true)
    expect(canChangePlatformFee('ADMIN')).toBe(true)
    expect(canChangePlatformFee('SUPER_ADMIN')).toBe(true)
    expect(canChangePlatformFee('SUPPORT')).toBe(false)
  })

  it('canModeratePortfolio for SUPPORT, ADMIN, SUPER_ADMIN', () => {
    expect(canModeratePortfolio('SUPPORT')).toBe(true)
    expect(canModeratePortfolio('ADMIN')).toBe(true)
    expect(canModeratePortfolio('SUPER_ADMIN')).toBe(true)
    expect(canModeratePortfolio('FINANCE')).toBe(false)
  })

  it('canViewAudit for ADMIN, SUPER_ADMIN', () => {
    expect(canViewAudit('ADMIN')).toBe(true)
    expect(canViewAudit('SUPER_ADMIN')).toBe(true)
    expect(canViewAudit('SUPPORT')).toBe(false)
    expect(canViewAudit('FINANCE')).toBe(false)
  })

  it('canViewAnalytics for ADMIN, SUPER_ADMIN', () => {
    expect(canViewAnalytics('ADMIN')).toBe(true)
    expect(canViewAnalytics('SUPER_ADMIN')).toBe(true)
    expect(canViewAnalytics('SUPPORT')).toBe(false)
    expect(canViewAnalytics('FINANCE')).toBe(false)
  })

  it('canToggleFeatured for ADMIN, SUPER_ADMIN', () => {
    expect(canToggleFeatured('ADMIN')).toBe(true)
    expect(canToggleFeatured('SUPER_ADMIN')).toBe(true)
    expect(canToggleFeatured('SUPPORT')).toBe(false)
  })
})
