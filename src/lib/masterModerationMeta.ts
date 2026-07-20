import type { MasterModerationStatus } from '@/types/admin'

export interface MasterModerationMeta {
  label: string
  colorClass: string
}

/**
 * RU label + color for a master's moderation status — shown as a SECONDARY badge
 * next to the account status in admin lists, so a master that is blocked / under
 * review via moderation isn't mistaken for a plain active account (the account
 * `status` stays ACTIVE while moderation is PENDING/REJECTED/BLOCKED).
 */
const REGISTRY: Record<MasterModerationStatus, MasterModerationMeta> = {
  DRAFT:    { label: 'Черновик профиля',     colorClass: 'bg-muted text-foreground/60' },
  PENDING:  { label: 'Мастер на проверке',  colorClass: 'bg-state-warning/10 text-state-warning' },
  APPROVED: { label: 'Мастер одобрен',      colorClass: 'bg-state-success/10 text-state-success' },
  PAUSED:   { label: 'На паузе',            colorClass: 'bg-state-warning/10 text-state-warning' },
  // REJECTED is reversible (resubmit) → warning; BLOCKED is the terminal
  // punitive state and keeps sole ownership of the error colour.
  REJECTED: { label: 'Мастер отклонён',     colorClass: 'bg-state-warning/10 text-state-warning' },
  BLOCKED:  { label: 'Мастер заблокирован', colorClass: 'bg-state-error/10 text-state-error' },
}

/**
 * Status → badge classes only. Re-exported as `MOD_STATUS_COLORS` from
 * `master-profile-ui` — it used to be a hand-maintained (and light-mode-only)
 * copy of this table, which drifted; deriving it keeps one source of truth.
 */
export const MASTER_MODERATION_COLORS: Record<MasterModerationStatus, string> =
  Object.fromEntries(
    Object.entries(REGISTRY).map(([status, meta]) => [status, meta.colorClass]),
  ) as Record<MasterModerationStatus, string>

export function getMasterModerationMeta(status: MasterModerationStatus): MasterModerationMeta {
  return REGISTRY[status] ?? { label: status, colorClass: 'bg-muted text-foreground/60' }
}
