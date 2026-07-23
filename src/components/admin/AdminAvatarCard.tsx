'use client'

import { useState } from 'react'
import Image from 'next/image'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ReasonDialog } from '@/components/admin/ReasonDialog'
import { Trash2, User as UserIcon } from 'lucide-react'

/**
 * Avatar display + admin removal (with a reason). Reused for the account avatar
 * (User.avatarUrl) and the master profile avatar (MasterProfile.avatarUrl).
 * Deletion purges the S3 object server-side; masters are notified of the reason.
 */
export function AdminAvatarCard({
  title,
  avatarUrl,
  canDelete,
  isPending,
  onDelete,
}: {
  title: string
  avatarUrl: string | null | undefined
  canDelete: boolean
  isPending: boolean
  onDelete: (reason: string) => void
}) {
  const [confirmOpen, setConfirmOpen] = useState(false)

  return (
    <Card variant="flat" className="space-y-3">
      <p className="font-semibold">{title}</p>
      <div className="flex items-center gap-4">
        <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full bg-surface-tinted ring-1 ring-border-rest">
          {avatarUrl ? (
            <Image src={avatarUrl} alt={title} fill sizes="80px" className="object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-text-muted">
              <UserIcon size={28} />
            </div>
          )}
        </div>
        {avatarUrl && canDelete && (
          <Button
            variant="outline"
            size="sm"
            className="h-9 text-xs text-state-error border-state-error/30"
            disabled={isPending}
            onClick={() => setConfirmOpen(true)}
          >
            <Trash2 size={14} className="mr-1" /> Удалить аватар
          </Button>
        )}
        {!avatarUrl && <span className="text-sm text-text-muted">Нет аватара</span>}
      </div>

      <ReasonDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Удалить аватар"
        description="Фото будет удалено безвозвратно. Укажите причину — она попадёт в аудит, а мастеру придёт уведомление."
        actionLabel="Удалить"
        actionVariant="destructive"
        isPending={isPending}
        onConfirm={(reason) => { onDelete(reason); setConfirmOpen(false) }}
      />
    </Card>
  )
}
