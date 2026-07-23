'use client'

import Image from 'next/image'
import { ExternalLink, User as UserIcon, ArrowDown } from 'lucide-react'
import { Card } from '@/components/ui/card'
import type { AdminMasterProfile } from '@/types/admin'
import { MOD_STATUS_COLORS, usePublicProfileHref } from '@/lib/master-profile-ui'
import { getMasterModerationMeta } from '@/lib/masterModerationMeta'

/**
 * Compact master quick-summary shown at the TOP of the admin user-detail page
 * (for MASTER users), so a moderator immediately sees the master avatar, name,
 * moderation status, city/visibility and completeness, and can jump straight to
 * the public profile — instead of scrolling past the (often empty) account
 * avatar to reach the full management section below.
 */
export function MasterSummaryHeader({ profile, masterId }: { profile: AdminMasterProfile; masterId: string }) {
  const publicHref = usePublicProfileHref(profile.slug, masterId)
  const pending = profile.moderationStatus === 'PENDING'
  // Guard against a null/undefined/NaN completeness slipping through the `number`
  // type at runtime — Math.min(100, NaN) is NaN → "NaN%" label + bad bar width.
  const completeness = Number.isFinite(profile.profileCompleteness)
    ? Math.max(0, Math.min(100, profile.profileCompleteness))
    : 0

  return (
    <Card variant="flat">
      <div className="flex items-start gap-4">
        <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-full bg-surface-tinted ring-1 ring-border-rest">
          {profile.avatarUrl ? (
            <Image src={profile.avatarUrl} alt={profile.displayName || 'Аватар мастера'} fill sizes="64px" className="object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-text-muted">
              <UserIcon size={24} />
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-xl font-semibold">{profile.displayName}</p>
            <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${MOD_STATUS_COLORS[profile.moderationStatus] ?? 'bg-muted text-foreground/60'}`}>
              {pending ? 'Нужно подтвердить' : getMasterModerationMeta(profile.moderationStatus).label}
            </span>
          </div>
          <p className="text-sm text-text-muted">
            {profile.city}{!profile.isActive && ' · скрыт'}
          </p>
          <div>
            <div className="flex justify-between text-xs text-text-muted">
              <span>Заполненность профиля</span>
              <span>{completeness}%</span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-surface-tinted">
              <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${completeness}%` }} />
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <a
          href={publicHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium hover:bg-surface-tinted transition-colors"
        >
          Открыть публичный профиль <ExternalLink size={14} />
        </a>
        <a
          href="#master-profile"
          className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm text-text-muted hover:bg-surface-tinted transition-colors"
        >
          Управление профилем <ArrowDown size={14} />
        </a>
      </div>
    </Card>
  )
}
