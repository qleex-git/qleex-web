import { cn } from '@/lib/utils'
import { displayName, primaryIdentifier } from '@/lib/adminIdentity'
import type { AdminUserDetail } from '@/types/admin'

/**
 * Consistent person identity for admin lists: name (left, bold) + email/identifier
 * (right, muted) on one line, with a short id below. When there is no name, the
 * identifier becomes the primary line. One component → no per-page divergence.
 */
export function PersonIdentity({
  user,
  showId = true,
  className,
}: {
  user: AdminUserDetail
  showId?: boolean
  className?: string
}) {
  const name = displayName(user)
  const ident = primaryIdentifier(user)

  return (
    <div className={cn('min-w-0', className)}>
      <div className="flex flex-wrap items-baseline gap-x-2">
        <span className="truncate text-[14px] font-medium text-foreground">{name ?? ident}</span>
        {name && <span className="truncate text-[13px] text-text-muted">{ident}</span>}
      </div>
      {showId && <p className="truncate text-xs text-text-muted font-mono">{user.id.slice(0, 8)}…</p>}
    </div>
  )
}
