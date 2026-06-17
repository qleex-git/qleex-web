'use client'

import { useEffect, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { adminApi, handleStaffError } from '@/lib/admin-api'
import { AdminAvatarCard } from '@/components/admin/AdminAvatarCard'
import { AddressVerifyCard } from '@/components/admin/AddressVerifyCard'
import { AdminPortfolioGallery } from '@/components/admin/AdminPortfolioGallery'
import { toast } from 'sonner'
import { ExternalLink } from 'lucide-react'
import type { AdminMasterProfile } from '@/types/admin'

const MOD_STATUS_COLORS: Record<string, string> = {
  APPROVED: 'bg-green-100 text-green-700',
  PENDING: 'bg-amber-100 text-amber-700',
  REJECTED: 'bg-red-100 text-red-700',
  BLOCKED: 'bg-red-100 text-red-800',
}

/**
 * Public profile lives on the client origin (qleex.com); admin runs on admin.qleex.com.
 * Computed client-side after mount to avoid an SSR/CSR hydration mismatch (the absolute
 * cross-origin URL can't be known during the server render pass).
 */
export function usePublicProfileHref(slug: string | null, id: string): string {
  const path = `/masters/${slug ?? id}`
  const [href, setHref] = useState(path)
  useEffect(() => {
    // Client-only derivation: the absolute cross-origin URL is unknowable during SSR, so we
    // render the relative path first (matching the server output) then upgrade after mount.
    const host = window.location.host.replace(/^admin\./, '')
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHref(`${window.location.protocol}//${host}${path}`)
  }, [path])
  return href
}

/**
 * Unified master-profile management embedded in the admin user-detail page:
 * avatar (delete), profile summary + moderation status + public link, address
 * verification, and the portfolio gallery. Replaces the standalone
 * /portfolio and /master-addresses tabs.
 */
export function MasterProfileAdminSection({
  userId,
  masterId,
  profile,
  canModerate,
}: {
  userId: string
  masterId: string
  profile: AdminMasterProfile
  canModerate: boolean
}) {
  const qc = useQueryClient()
  const pending = profile.moderationStatus === 'PENDING'
  const publicHref = usePublicProfileHref(profile.slug, masterId)

  const deleteAvatar = useMutation({
    mutationFn: (reason: string) => adminApi.deleteMasterAvatar(masterId, reason),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'user', userId] })
      toast.success('Аватар удалён')
    },
    onError: handleStaffError,
  })

  return (
    <div id="master-profile" className="space-y-4 scroll-mt-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Профиль мастера</h2>
        <a
          href={publicHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
        >
          Открыть публичный профиль <ExternalLink size={14} />
        </a>
      </div>

      {/* Summary + moderation status */}
      <div
        className={
          'rounded-2xl border p-5 space-y-2 ' +
          (pending ? 'border-state-warning/40 bg-state-warning/5' : 'bg-white')
        }
      >
        <div className="flex items-center justify-between gap-2">
          <p className="font-semibold">{profile.displayName}</p>
          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${MOD_STATUS_COLORS[profile.moderationStatus] ?? 'bg-gray-100 text-gray-700'}`}>
            {pending ? 'Нужно подтвердить' : profile.moderationStatus}
          </span>
        </div>
        <p className="text-sm text-text-muted">{profile.city}{!profile.isActive && ' · скрыт'}</p>
        {profile.bio && <p className="text-sm">{profile.bio}</p>}
        {profile.moderationReasonNote && (
          <p className="text-xs text-text-muted">Комментарий модерации: {profile.moderationReasonNote}</p>
        )}
        <p className="text-xs text-text-muted">Заполненность профиля: {profile.profileCompleteness}%</p>
        {pending && (
          <p className="text-xs text-state-warning">
            Профиль ожидает модерации — подтвердите или отклоните во вкладке «Модерация».
          </p>
        )}
      </div>

      <AdminAvatarCard
        title="Аватар мастера"
        avatarUrl={profile.avatarUrl}
        canDelete={canModerate}
        isPending={deleteAvatar.isPending}
        onDelete={(reason) => deleteAvatar.mutate(reason)}
      />

      <AddressVerifyCard masterId={masterId} profile={profile} canModerate={canModerate} />

      <AdminPortfolioGallery masterId={masterId} canModerate={canModerate} />
    </div>
  )
}
