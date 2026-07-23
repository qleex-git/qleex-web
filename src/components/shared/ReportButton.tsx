'use client'

import { useState } from 'react'
import { Flag } from 'lucide-react'
import { useMutation } from '@tanstack/react-query'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { abuseApi } from '@/lib/api/misc'
import { useAuthStore } from '@/stores/auth'

interface ReportButtonProps {
  targetType: 'USER' | 'MASTER' | 'BOOKING_CHAT' | 'REVIEW'
  /** Domain id of the reported object (e.g. master profile id) — stored as context_id. */
  contextId?: string
  className?: string
}

/**
 * User-facing "Пожаловаться" affordance. Submits an abuse report into the admin moderation queue.
 * Author-only / rate-limit / dedup are enforced server-side; the client only collects a reason.
 * Hidden for unauthenticated viewers (the endpoint requires a session).
 */
export function ReportButton({ targetType, contextId, className }: ReportButtonProps) {
  const hydrated = useAuthStore((s) => s.hydrated)
  const isAuthed = useAuthStore((s) => !!s.user)
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [done, setDone] = useState(false)

  const mutation = useMutation({
    mutationFn: () => abuseApi.report({ targetType, contextId, reason: reason.trim() }),
    onSuccess: () => {
      setDone(true)
      setReason('')
    },
  })

  // Wait for persisted auth to rehydrate before deciding visibility — avoids a flash/layout
  // shift where the button pops in after the store loads from localStorage.
  if (!hydrated || !isAuthed) return null

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (next) {
          setDone(false)
          mutation.reset()
        }
      }}
    >
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label="Пожаловаться"
          className={
            className ??
            'flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/15 text-white backdrop-blur-md transition-colors hover:bg-white/25'
          }
        >
          <Flag size={18} />
        </button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        {done ? (
          <div className="space-y-4 py-2 text-center">
            <DialogTitle>Жалоба отправлена</DialogTitle>
            <DialogDescription>Спасибо — модераторы рассмотрят её.</DialogDescription>
            <Button onClick={() => setOpen(false)}>Закрыть</Button>
          </div>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Пожаловаться</DialogTitle>
              <DialogDescription>Опишите, что не так. Модераторы рассмотрят жалобу.</DialogDescription>
            </DialogHeader>
            <Textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={2000}
              rows={4}
              aria-label="Причина жалобы"
              placeholder="Причина жалобы…"
            />
            {/* role="alert" — without it the failure is only ever conveyed by
                colour: the dialog stays open, the button re-enables, and a
                screen-reader user is told nothing about why nothing happened. */}
            {mutation.isError && (
              <p role="alert" className="text-sm text-state-error">Не удалось отправить. Попробуйте позже.</p>
            )}
            <DialogFooter>
              <Button variant="ghost" onClick={() => setOpen(false)}>
                Отмена
              </Button>
              <Button
                disabled={reason.trim().length < 5 || mutation.isPending}
                onClick={() => mutation.mutate()}
              >
                Отправить
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
