/**
 * Audit action taxonomy — classifies the ~150 open-ended `action` strings the
 * backend emits into a small set of categories + a severity level, and produces
 * a human-friendly label. Purely presentational: the backend remains the source
 * of truth for what actions exist (the picker is populated from
 * `GET /admin/audit/actions`); this only decorates them.
 *
 * Matching is prefix/keyword based and order-sensitive — the first rule that
 * matches wins, so put the most specific rules first.
 */

export type AuditCategory =
  | 'security'
  | 'auth'
  | 'staff'
  | 'account'
  | 'payments'
  | 'moderation'
  | 'email'
  | 'identity'
  | 'booking'
  | 'clients'
  | 'support'
  | 'address'
  | 'read'
  | 'other'

export type AuditSeverity = 'critical' | 'high' | 'medium' | 'low'

export interface AuditClassification {
  category: AuditCategory
  categoryLabel: string
  severity: AuditSeverity
}

export const CATEGORY_LABEL: Record<AuditCategory, string> = {
  security: 'Безопасность',
  auth: 'Аутентификация',
  staff: 'Сотрудники',
  account: 'Аккаунт',
  payments: 'Платежи',
  moderation: 'Модерация',
  email: 'Email',
  identity: 'Идентичность',
  booking: 'Брони',
  clients: 'Клиентская база',
  support: 'Поддержка',
  address: 'Адреса',
  read: 'Просмотр / экспорт',
  other: 'Прочее',
}

export const SEVERITY_LABEL: Record<AuditSeverity, string> = {
  critical: 'Критично',
  high: 'Важно',
  medium: 'Обычное',
  low: 'Просмотр',
}

/**
 * Tailwind classes for the category badge (bg + text).
 *
 * Deliberately NOT collapsed onto the four `state-*` tokens: here hue is the
 * information — it is what lets an operator scan a 200-row audit table and
 * separate `payments` from `moderation` at a glance. Semantic status maps
 * (payout / user-status / moderation) DO use the tokens; this one stays
 * categorical. Each entry carries an explicit dark-mode pair — the light-only
 * `bg-*-100` shades rendered as glaring white chips on the dark admin surface.
 */
export const CATEGORY_BADGE: Record<AuditCategory, string> = {
  security: 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300',
  auth: 'bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300',
  staff: 'bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300',
  account: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  payments: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  moderation: 'bg-orange-100 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300',
  email: 'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
  identity: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300',
  booking: 'bg-teal-100 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300',
  clients: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-500/15 dark:text-cyan-300',
  support: 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
  address: 'bg-lime-100 text-lime-700 dark:bg-lime-500/15 dark:text-lime-300',
  read: 'bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-gray-300',
  other: 'bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-gray-300',
}

/** Dot colour expressing severity, shown next to each row. */
export const SEVERITY_DOT: Record<AuditSeverity, string> = {
  critical: 'bg-state-error',
  high: 'bg-state-warning',
  medium: 'bg-state-info',
  low: 'bg-foreground/25',
}

type Rule = { test: (a: string) => boolean; category: AuditCategory; severity: AuditSeverity }

const startsWith = (...p: string[]) => (a: string) => p.some((x) => a.startsWith(x))
const includes = (...s: string[]) => (a: string) => s.some((x) => a.includes(x))

const RULES: Rule[] = [
  // Security first — suspicious activity, chain tamper, token/device anomalies.
  { test: includes('SUSPICIOUS', 'TAMPERED', 'CLONE_SUSPECTED', 'REUSE_DETECTED', 'IP_BLOCKED', 'DEVICE_MISMATCH', 'DEVICE_MISSING', 'SURFACE_MISMATCH', 'ACCOUNT_LOCKED', 'LOGIN_RISK'), category: 'security', severity: 'critical' },
  { test: includes('STEP_UP_FAILED', 'VERIFY_FAILED', 'LOGIN_FAILED', 'RECOVERY_CODE_FAILED', 'BLOCKED'), category: 'security', severity: 'high' },

  // Reads / exports — lowest severity.
  { test: startsWith('VIEW_', 'EXPORT_'), category: 'read', severity: 'low' },
  { test: includes('_VIEWED', 'DATA_EXPORT', 'EARNINGS_EXPORT', 'AUDIT_HEAD_SEALED'), category: 'read', severity: 'low' },

  // Staff governance.
  { test: startsWith('STAFF_', 'ROLE_GRANT_', 'SET_STAFF_PASSWORD'), category: 'staff', severity: 'high' },

  // Account-level admin actions on a user.
  { test: includes('CHANGE_USER_ROLE', 'CHANGE_USER_STATUS', 'ACCOUNT_DELETION', 'USER_REGISTERED', 'REGISTRATION_PENDING', 'LEGAL_', 'AGE_DECLARATION'), category: 'account', severity: 'high' },

  // Payments / payouts / cards / fees / tax — high-touch financial admin.
  { test: startsWith('PAYOUT_', 'CARD_', 'FNS_', 'FORCE_CAPTURE', 'FORCE_CANCEL', 'RETRY_PAYOUT'), category: 'payments', severity: 'high' },
  { test: includes('PLATFORM_FEE', 'FEE_PROMOTION', 'TAX_STATUS', 'MASTER_INN'), category: 'payments', severity: 'high' },
  // Individual payment lifecycle (capture / void / refund / autopay) — routine, medium.
  { test: startsWith('PAYMENT_', 'AUTOPAY_'), category: 'payments', severity: 'medium' },

  // Moderation of masters / salons / portfolio / reviews / abuse.
  { test: includes('MASTER_PROFILE', 'MODERATE', 'PORTFOLIO', 'ABUSE_REPORT', 'TOGGLE_FEATURED', 'VERIFY_MASTER_ADDRESS', 'SERVICE_CATEGORY', 'SALON'), category: 'moderation', severity: 'medium' },
  // Reviews — startsWith so it does NOT swallow EMAIL_CAMPAIGN_REVIEW_*.
  { test: startsWith('REVIEW_'), category: 'moderation', severity: 'medium' },

  // Support / trust — tickets.
  { test: startsWith('TICKET_'), category: 'support', severity: 'medium' },

  // Email-change is identity management, not the email subsystem — must precede EMAIL_.
  { test: startsWith('EMAIL_CHANGE', 'EMAIL_ADD'), category: 'identity', severity: 'medium' },

  // Email subsystem (campaigns, delivery, suppression, postbox webhooks).
  { test: startsWith('EMAIL_', 'POSTBOX_'), category: 'email', severity: 'medium' },

  // Identity / phone linking.
  { test: startsWith('IDENTITY_', 'PHONE_', 'TRUSTED_DEVICE_'), category: 'identity', severity: 'medium' },
  { test: includes('SESSION', 'STEP_UP', 'MFA', 'RECOVERY_CODES'), category: 'identity', severity: 'medium' },

  // Auth flows (login success path).
  { test: startsWith('OTP_', 'OAUTH_', 'TELEGRAM_', 'MAGIC_LINK_'), category: 'auth', severity: 'medium' },

  // Bookings — full client lifecycle: walk-in, reschedule, move, arrival, tips, promo, admin actions.
  // CLIENT_ARRIVED is a booking event and must be matched here, before the CLIENT_ client-base rule.
  { test: startsWith('BOOKING_', 'ADMIN_CANCEL', 'ADMIN_COMPLETE', 'ADMIN_CONFIRM', 'ADMIN_NO_SHOW', 'RECURRING_BOOKING', 'TIP_', 'PROMO_CODE_', 'CLIENT_ARRIVED', 'AUTO_COMPLETED'), category: 'booking', severity: 'medium' },

  // Master's client base — imports, merges, stubs, notes, packages.
  { test: startsWith('CLIENT_', 'PACKAGE_', 'STUB_'), category: 'clients', severity: 'medium' },

  // Saved addresses.
  { test: includes('SAVED_ADDRESS'), category: 'address', severity: 'low' },
]

export function classifyAction(action: string): AuditClassification {
  const matched = RULES.find((r) => r.test(action))
  const category = matched?.category ?? 'other'
  const severity = matched?.severity ?? 'medium'
  return { category, categoryLabel: CATEGORY_LABEL[category], severity }
}

/** Turn `CHANGE_USER_ROLE` → `Change user role` for a readable label (code kept alongside in the UI). */
export function humanizeAction(action: string): string {
  const lower = action.replace(/_/g, ' ').toLowerCase()
  return lower.charAt(0).toUpperCase() + lower.slice(1)
}
