'use client'

import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Bookmark, Check, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/axios'
import { cn } from '@/lib/utils'
import { Card } from '@/components/ui/card'

interface SaveStudioSuggestionProps {
  bookingId: string
  masterDisplayName: string
  /** Pre-check — hide the suggestion when the booking doesn't have a
   *  real address to copy (backend still gates it, but client-side
   *  filtering avoids a pointless CTA). */
  hasAddress: boolean
  /** Only rendered for COMPLETED bookings. Parent decides, but we also
   *  double-check here as a safety net so consumers never accidentally
   *  render the CTA before the visit happened. */
  status: string
  className?: string
}

/**
 * "Понравилось? Сохраните студию" — Russian-market re-booking loop
 * inspired by Yandex Maps "Save place" pattern.
 *
 * Shown in the BookingDetail sheet once a visit completes. One click
 * hits `POST /api/v1/app/me/addresses/from-booking/{id}` which copies
 * the master's EXACT address into the client's saved Other addresses
 * with title "Студия {master}". The backend gates on ownership +
 * COMPLETED status + master having coordinates, so a reject surfaces
 * as a toast with the server's own message.
 *
 * After a successful save the button flips to a success pill ("В
 * сохранённых") to stop double-saves. Refresh resets — that's fine,
 * HOME/WORK uniqueness doesn't apply to OTHER so dup-save is benign
 * but we save the roundtrip.
 */
export function SaveStudioSuggestion({
  bookingId,
  masterDisplayName,
  hasAddress,
  status,
  className,
}: SaveStudioSuggestionProps) {
  const qc = useQueryClient()
  const [saved, setSaved] = useState(false)

  const mutation = useMutation({
    mutationFn: async () => {
      const res = await api.post(`/app/me/addresses/from-booking/${bookingId}`)
      return res.data?.data
    },
    onSuccess: () => {
      setSaved(true)
      toast.success('Студия сохранена в ваших адресах')
      qc.invalidateQueries({ queryKey: ['saved-addresses'] })
    },
    onError: (err: unknown) => {
      const message = extractMessage(err) ?? 'Не удалось сохранить студию'
      toast.error(message)
    },
  })

  if (status !== 'COMPLETED' || !hasAddress) return null

  return (
    <Card
      asChild
      variant="flat"
      padding="none"
      className={cn(
        'flex-row w-full items-center gap-3 p-3 text-left transition-colors',
        'hover:bg-surface-tinted disabled:cursor-default disabled:hover:bg-card',
        className,
      )}
    >
    <button
      type="button"
      onClick={() => {
        if (saved || mutation.isPending) return
        mutation.mutate()
      }}
      disabled={saved || mutation.isPending}
    >
      <span
        className={cn(
          'flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors',
          saved ? 'bg-state-success/10 text-state-success' : 'bg-primary/10 text-primary',
        )}
      >
        {mutation.isPending ? (
          <Loader2 size={16} className="animate-spin" />
        ) : saved ? (
          <Check size={16} aria-hidden="true" />
        ) : (
          <Bookmark size={16} aria-hidden="true" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-foreground">
          {saved ? 'Студия сохранена' : 'Сохранить студию'}
        </p>
        <p className="truncate text-xs text-text-muted">
          {saved
            ? 'Найдёте её в «Мои адреса» → Другие'
            : `${masterDisplayName} — быстрый повторный выбор в каталоге`}
        </p>
      </span>
    </button>
    </Card>
  )
}

function extractMessage(err: unknown): string | undefined {
  if (typeof err !== 'object' || err === null) return undefined
  const e = err as { response?: { data?: { message?: string; error?: string } }; message?: string }
  return e.response?.data?.message ?? e.response?.data?.error ?? e.message
}
