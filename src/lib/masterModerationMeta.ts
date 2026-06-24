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
  DRAFT:    { label: 'Черновик профиля',     colorClass: 'bg-gray-100 text-gray-600' },
  PENDING:  { label: 'Мастер на проверке',  colorClass: 'bg-amber-100 text-amber-700' },
  APPROVED: { label: 'Мастер одобрен',      colorClass: 'bg-green-100 text-green-700' },
  REJECTED: { label: 'Мастер отклонён',     colorClass: 'bg-orange-100 text-orange-700' },
  BLOCKED:  { label: 'Мастер заблокирован', colorClass: 'bg-red-100 text-red-700' },
}

export function getMasterModerationMeta(status: MasterModerationStatus): MasterModerationMeta {
  return REGISTRY[status] ?? { label: status, colorClass: 'bg-gray-100 text-gray-700' }
}
