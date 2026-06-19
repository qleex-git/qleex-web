import { cn } from '@/lib/utils'
import { getUserStatusMeta } from '@/lib/userStatusMeta'
import { getMasterModerationMeta } from '@/lib/masterModerationMeta'
import type { MasterModerationStatus } from '@/types/admin'

/**
 * Single source of truth for rendering an account status in the admin (one
 * format, no per-page divergence). Always shows the RU account-status label;
 * when a master's moderation status is provided and not APPROVED, appends a
 * second badge so a blocked/pending master is unmistakable next to «Активен».
 */
export function UserStatusBadge({
  status,
  moderationStatus,
  className,
}: {
  status: string
  moderationStatus?: MasterModerationStatus | null
  className?: string
}) {
  const meta = getUserStatusMeta(status)
  const showModeration = moderationStatus && moderationStatus !== 'APPROVED'
  const modMeta = showModeration ? getMasterModerationMeta(moderationStatus) : null

  return (
    <span className={cn('inline-flex flex-wrap items-center gap-1', className)}>
      <span className={cn('inline-flex items-center rounded-lg px-2 py-0.5 text-xs font-medium', meta.colorClass)}>
        {meta.label}
      </span>
      {modMeta && (
        <span className={cn('inline-flex items-center rounded-lg px-2 py-0.5 text-xs font-medium', modMeta.colorClass)}>
          {modMeta.label}
        </span>
      )}
    </span>
  )
}
