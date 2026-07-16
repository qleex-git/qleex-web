'use client'

import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { adminApi, handleStaffError } from '@/lib/admin-api'
import { AdminAvatarCard } from '@/components/admin/AdminAvatarCard'
import { AddressVerifyCard } from '@/components/admin/AddressVerifyCard'
import { AdminPortfolioGallery } from '@/components/admin/AdminPortfolioGallery'
import { ReasonDialog } from '@/components/admin/ReasonDialog'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import { ExternalLink, Unlock } from 'lucide-react'
import type { AdminMasterProfile } from '@/types/admin'
import { MOD_STATUS_COLORS, usePublicProfileHref } from '@/lib/master-profile-ui'
import { getMasterModerationMeta } from '@/lib/masterModerationMeta'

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
  const isBlocked = profile.moderationStatus === 'BLOCKED'
  const publicHref = usePublicProfileHref(profile.slug, masterId)
  const [unblockOpen, setUnblockOpen] = useState(false)

  const deleteAvatar = useMutation({
    mutationFn: (reason: string) => adminApi.deleteMasterAvatar(masterId, reason),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'user', userId] })
      toast.success('Аватар удалён')
    },
    onError: handleStaffError,
  })

  // BLOCKED → APPROVED. The only way out of a block; restores the master to the catalogue.
  const unblock = useMutation({
    mutationFn: (reason: string) => adminApi.unblockMaster(masterId, reason),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'user', userId] })
      toast.success('Профиль разблокирован')
      setUnblockOpen(false)
    },
    onError: (err) => { handleStaffError(err); setUnblockOpen(false) },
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
          (pending ? 'border-state-warning/40 bg-state-warning/5' : 'bg-card')
        }
      >
        <div className="flex items-center justify-between gap-2">
          <p className="font-semibold">{profile.displayName}</p>
          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${MOD_STATUS_COLORS[profile.moderationStatus] ?? 'bg-gray-100 text-gray-700'}`}>
            {pending ? 'Нужно подтвердить' : getMasterModerationMeta(profile.moderationStatus).label}
          </span>
        </div>
        <p className="text-sm text-text-muted">{profile.city}{!profile.isActive && ' · скрыт'}</p>
        {profile.bio && <p className="text-sm">{profile.bio}</p>}
        {profile.moderationReasonNote && (
          <p className="text-xs text-text-muted">Комментарий модерации: {profile.moderationReasonNote}</p>
        )}
        <p className="text-xs text-text-muted">Заполненность профиля: {Number.isFinite(profile.profileCompleteness) ? profile.profileCompleteness : 0}%</p>
        {pending && (
          <p className="text-xs text-state-warning">
            Профиль ожидает модерации — подтвердите или отклоните во вкладке «Модерация».
          </p>
        )}
        {isBlocked && canModerate && (
          <div className="pt-1">
            <Button
              variant="outline"
              size="sm"
              className="rounded-xl text-state-success border-state-success/30 hover:bg-state-success/10"
              disabled={unblock.isPending}
              onClick={() => setUnblockOpen(true)}
            >
              <Unlock size={14} className="mr-1.5" /> Разблокировать
            </Button>
          </div>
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

      <ReasonDialog
        open={unblockOpen}
        onOpenChange={setUnblockOpen}
        title="Разблокировать профиль"
        description="Профиль снова станет виден в каталоге (статус «Одобрен»). Ранее отменённые записи не восстановятся. Укажите причину."
        actionLabel="Разблокировать"
        isPending={unblock.isPending}
        onConfirm={(reason) => unblock.mutate(reason)}
      />
    </div>
  )
}
