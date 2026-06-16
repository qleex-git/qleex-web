import { isStaffRole, type StaffRole } from './staff'

export type FrontendPermission =
  | 'VIEW_USERS' | 'CHANGE_USER_ROLE' | 'CHANGE_USER_STATUS'
  | 'CHANGE_PLATFORM_FEE' | 'TOGGLE_FEATURED' | 'MODERATE_PORTFOLIO' | 'MODERATE_MASTERS'
  | 'VIEW_BOOKINGS_ADMIN'
  | 'VIEW_ANALYTICS'
  | 'VIEW_AUDIT_LOG' | 'VIEW_PLATFORM_STATS'
  | 'VIEW_TICKETS' | 'REPLY_TICKET' | 'CHANGE_TICKET_STATUS'
  | 'VIEW_PAYMENTS' | 'FORCE_CAPTURE' | 'FORCE_CANCEL' | 'VIEW_STUCK_PAYMENTS'
  | 'VIEW_PAYOUTS' | 'RETRY_PAYOUT' | 'VERIFY_PAYOUT_SETTINGS' | 'REJECT_PAYOUT_SETTINGS' | 'VIEW_PAYOUT_STATS'
  | 'MANAGE_EMAIL_CAMPAIGNS'
  | 'MANAGE_STAFF'

const ALL_PERMISSIONS: FrontendPermission[] = [
  'VIEW_USERS', 'CHANGE_USER_ROLE', 'CHANGE_USER_STATUS',
  'CHANGE_PLATFORM_FEE', 'TOGGLE_FEATURED', 'MODERATE_PORTFOLIO', 'MODERATE_MASTERS',
  'VIEW_BOOKINGS_ADMIN',
  'VIEW_ANALYTICS',
  'VIEW_AUDIT_LOG', 'VIEW_PLATFORM_STATS',
  'VIEW_TICKETS', 'REPLY_TICKET', 'CHANGE_TICKET_STATUS',
  'VIEW_PAYMENTS', 'FORCE_CAPTURE', 'FORCE_CANCEL', 'VIEW_STUCK_PAYMENTS',
  'VIEW_PAYOUTS', 'RETRY_PAYOUT', 'VERIFY_PAYOUT_SETTINGS', 'REJECT_PAYOUT_SETTINGS', 'VIEW_PAYOUT_STATS',
  'MANAGE_EMAIL_CAMPAIGNS',
  'MANAGE_STAFF',
]

const ROLE_PERMISSIONS: Record<StaffRole, Set<FrontendPermission>> = {
  SUPPORT: new Set([
    'VIEW_USERS', 'VIEW_BOOKINGS_ADMIN',
    'VIEW_PAYMENTS', 'VIEW_PAYOUTS',
    'VIEW_TICKETS', 'REPLY_TICKET', 'CHANGE_TICKET_STATUS',
    'MODERATE_PORTFOLIO', 'MODERATE_MASTERS',
  ]),
  FINANCE: new Set([
    'VIEW_PAYMENTS', 'FORCE_CAPTURE', 'FORCE_CANCEL', 'VIEW_STUCK_PAYMENTS',
    'VIEW_PAYOUTS', 'RETRY_PAYOUT', 'VERIFY_PAYOUT_SETTINGS', 'REJECT_PAYOUT_SETTINGS', 'VIEW_PAYOUT_STATS',
    'CHANGE_PLATFORM_FEE',
  ]),
  ADMIN: new Set([
    'VIEW_USERS', 'CHANGE_USER_STATUS',
    'CHANGE_PLATFORM_FEE', 'TOGGLE_FEATURED', 'MODERATE_PORTFOLIO', 'MODERATE_MASTERS',
    'VIEW_BOOKINGS_ADMIN',
    'VIEW_PAYMENTS', 'VIEW_STUCK_PAYMENTS',
    'VIEW_PAYOUTS', 'VERIFY_PAYOUT_SETTINGS', 'VIEW_PAYOUT_STATS',
    'VIEW_ANALYTICS',
    'VIEW_TICKETS', 'REPLY_TICKET', 'CHANGE_TICKET_STATUS',
    'VIEW_AUDIT_LOG', 'VIEW_PLATFORM_STATS',
    'MANAGE_EMAIL_CAMPAIGNS',
    'MANAGE_STAFF',
  ]),
  SUPER_ADMIN: new Set(ALL_PERMISSIONS),
}

export function hasPermission(role: string, perm: FrontendPermission): boolean {
  if (!isStaffRole(role)) return false
  return ROLE_PERMISSIONS[role].has(perm)
}

// --- Surface access (strict role ↔ surface isolation) -----------------------
//
// Each subdomain (master / admin / support) admits ONLY the roles that belong to
// it. This is the frontend half of the cross-surface session-isolation fix: even
// if a session somehow reaches the wrong surface, the layout guard refuses to
// render it. SUPER_ADMIN is the superuser and may enter every staff surface.
//
// Placement of the staff roles across the two staff subdomains:
//   admin.qleex.com   → ADMIN, FINANCE, SUPER_ADMIN  (full staff console)
//   support.qleex.com → SUPPORT, SUPER_ADMIN          (support console)
// (The backend additionally gates each action by PERM_* authority.)
const ADMIN_SURFACE_ROLES = new Set<string>(['ADMIN', 'FINANCE', 'SUPER_ADMIN'])
const SUPPORT_SURFACE_ROLES = new Set<string>(['SUPPORT', 'SUPER_ADMIN'])

export function canAccessMaster(role: string): boolean { return role === 'MASTER' }
export function canAccessAdmin(role: string): boolean { return ADMIN_SURFACE_ROLES.has(role) }
export function canAccessSupport(role: string): boolean { return SUPPORT_SURFACE_ROLES.has(role) }
export function canChangeUserRole(role: string): boolean { return hasPermission(role, 'CHANGE_USER_ROLE') }
export function canChangeUserStatus(role: string): boolean { return hasPermission(role, 'CHANGE_USER_STATUS') }
export function canChangePlatformFee(role: string): boolean { return hasPermission(role, 'CHANGE_PLATFORM_FEE') }
export function canModeratePortfolio(role: string): boolean { return hasPermission(role, 'MODERATE_PORTFOLIO') }
export function canModerateMasters(role: string): boolean { return hasPermission(role, 'MODERATE_MASTERS') }
export function canViewAudit(role: string): boolean { return hasPermission(role, 'VIEW_AUDIT_LOG') }
export function canViewAnalytics(role: string): boolean { return hasPermission(role, 'VIEW_ANALYTICS') }
export function canToggleFeatured(role: string): boolean { return hasPermission(role, 'TOGGLE_FEATURED') }
export function canManageStaff(role: string): boolean { return hasPermission(role, 'MANAGE_STAFF') }
