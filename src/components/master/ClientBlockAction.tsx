'use client'

import { useState } from 'react'
import { Ban, ShieldOff, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { useBlockedClients, useBlockClient, useUnblockClient } from '@/hooks/useClientCrm'

interface ClientBlockActionProps {
  clientId: string
  clientName?: string | null
  /** Card is open — gate the blocklist fetch (mirrors the reliability card's lazy fetch). */
  enabled?: boolean
}

/**
 * «Чёрный список» — block / unblock a problem client (e.g. frequent no-shows) from ONLINE
 * self-booking. The block NEVER prevents the master adding them as a walk-in — only the client's
 * own online booking is refused server-side. There is no per-client "is blocked" endpoint, so we
 * cross-reference the master's blocklist by clientId (the DTO carries no name). Clients never see
 * this UI.
 */
export function ClientBlockAction({ clientId, clientName, enabled = true }: ClientBlockActionProps) {
  const { data: blocked, isLoading, isError } = useBlockedClients(enabled)
  const block = useBlockClient()
  const unblock = useUnblockClient()

  const [dialogOpen, setDialogOpen] = useState(false)
  const [reason, setReason] = useState('')

  const entry = blocked?.find((b) => b.clientId === clientId) ?? null
  const isBlocked = !!entry
  const name = clientName?.trim() || 'этого клиента'

  function handleBlock() {
    block.mutate(
      { clientId, reason: reason.trim() || null },
      {
        onSuccess: () => {
          setDialogOpen(false)
          setReason('')
          toast.success('Клиент заблокирован для онлайн-записи')
        },
        onError: () => toast.error('Не удалось заблокировать клиента'),
      },
    )
  }

  function handleUnblock() {
    unblock.mutate(clientId, {
      onSuccess: () => toast.success('Клиент снова может записаться онлайн'),
      onError: () => toast.error('Не удалось разблокировать клиента'),
    })
  }

  if (isLoading) {
    return (
      <div data-testid="client-block-loading" className="h-11 animate-pulse rounded-xl bg-surface-tinted" />
    )
  }

  if (isError) {
    return (
      <p data-testid="client-block-error" className="text-xs text-text-muted">
        Не удалось загрузить статус блокировки.
      </p>
    )
  }

  return (
    <div data-testid="client-block-action" className="space-y-2">
      {isBlocked ? (
        <>
          <div
            data-testid="client-block-badge"
            className="flex items-start gap-2 rounded-xl bg-state-error/10 px-3 py-2 text-state-error"
          >
            <Ban size={15} className="mt-0.5 shrink-0" />
            <div className="min-w-0 space-y-0.5">
              <p className="text-sm font-semibold">Заблокирован</p>
              <p className="text-xs">Не может записаться к вам онлайн. Запись как визит без записи по-прежнему доступна вам.</p>
              {entry?.reason && (
                <p data-testid="client-block-reason" className="text-xs opacity-90">
                  Причина: {entry.reason}
                </p>
              )}
            </div>
          </div>
          <Button
            variant="outline"
            className="w-full"
            data-testid="client-unblock-btn"
            disabled={unblock.isPending}
            onClick={handleUnblock}
          >
            <ShieldCheck size={16} /> Разблокировать онлайн-запись
          </Button>
        </>
      ) : (
        <>
          <Button
            variant="outline"
            className="w-full border-state-error/30 text-state-error hover:bg-state-error/5 hover:text-state-error"
            data-testid="client-block-btn"
            onClick={() => setDialogOpen(true)}
          >
            <ShieldOff size={16} /> Заблокировать онлайн-запись
          </Button>
          <p className="text-2xs text-text-muted">
            Клиент не сможет записаться к вам онлайн. Вы сможете добавить его вручную как визит без записи.
          </p>
        </>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent data-testid="client-block-dialog">
          <DialogHeader>
            <DialogTitle>Заблокировать онлайн-запись?</DialogTitle>
            <DialogDescription>
              {name} больше не сможет записаться к вам через онлайн-запись. Вы по-прежнему сможете добавить
              этого клиента вручную как визит без записи — блокировка касается только самостоятельной онлайн-записи.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1">
            {/* eslint-disable-next-line jsx-a11y/label-has-for */}
            <label htmlFor="client-block-reason-input" className="text-xs font-medium text-text-muted">
              Причина (необязательно)
            </label>
            <Textarea
              id="client-block-reason-input"
              aria-label="Причина блокировки"
              data-testid="block-reason-input"
              rows={2}
              maxLength={500}
              placeholder="Например: частые неявки"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" data-testid="block-cancel-btn" onClick={() => setDialogOpen(false)}>
              Отмена
            </Button>
            <Button
              variant="destructive"
              data-testid="block-confirm-btn"
              disabled={block.isPending}
              onClick={handleBlock}
            >
              Заблокировать
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
