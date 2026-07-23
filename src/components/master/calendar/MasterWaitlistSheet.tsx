'use client'

import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useMasterWaitlist } from '@/hooks/useMasterWaitlist'
import { mastersApi } from '@/lib/api'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Loader2, Users, Clock } from 'lucide-react'
import { EmptyState } from '@/components/shared/EmptyState'
import type { MasterWaitlistEntry } from '@/types/api'

interface MasterWaitlistSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** 'yyyy-MM-dd' — the calendar's selected day. */
  date: string
  /** Human label for the selected day (already localised by the calendar header). */
  dateLabel?: string
}

/** 'HH:mm:ss' | 'HH:mm' → 'HH:mm'. */
function hhmm(t?: string): string | null {
  return t ? t.slice(0, 5) : null
}

function windowLabel(e: MasterWaitlistEntry): string {
  const from = hhmm(e.desiredTimeFrom)
  const to = hhmm(e.desiredTimeTo)
  return from && to ? `${from}–${to}` : 'любое время'
}

function offerExpiryLabel(iso?: string): string | null {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  return d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
}

function initials(name?: string): string {
  if (!name) return '—'
  return name.trim().slice(0, 1).toUpperCase()
}

/**
 * T2.1 — master-facing queue for the selected day: who is waiting, for what, in FIFO order, and
 * whether an auto-offer is currently out (OFFERED). Read-only — the auto-offer engine already fills
 * a freed slot with the top of the queue; this gives the master visibility into the line. (A manual
 * "offer this idle gap to the next in line" action is a planned follow-up on CalendarDayInsights.)
 */
export function MasterWaitlistSheet({ open, onOpenChange, date, dateLabel }: MasterWaitlistSheetProps) {
  // Only fetch while the sheet is open (the header badge keeps its own copy of the same query key).
  const { data: entries, isLoading } = useMasterWaitlist(open ? date : null)
  const queryClient = useQueryClient()

  // Manual "offer the idle gap to the queue now" — the engine ranks + offers the top eligible client.
  const offerMutation = useMutation({
    mutationFn: () => mastersApi.offerWaitlistForDate(date).then((r) => r.data.data),
    onSuccess: (result) => {
      switch (result?.status) {
        case 'OFFERED':
          toast.success(`Слот предложен: ${result.offeredClientName ?? 'клиенту из очереди'}`)
          break
        case 'NO_MATCH':
          toast('Сейчас нет клиентов, которым подходит свободный слот')
          break
        case 'OFFER_PENDING':
          toast('Предложение уже отправлено — ждём ответа клиента')
          break
        case 'PAST_DATE':
          toast.error('Нельзя предложить слот на прошедший день')
          break
        case 'DISABLED':
          // Backend flag off (not a transient error) — don't show the generic failure toast.
          toast('Очередь ожидания сейчас недоступна')
          break
        default:
          toast.error('Не удалось предложить слот')
      }
      // The offered entry flips to OFFERED → refetch so the badge + row status update.
      queryClient.invalidateQueries({ queryKey: ['master-waitlist', date] })
    },
    onError: () => toast.error('Не удалось предложить слот'),
  })

  const hasActiveWaiters = (entries ?? []).some((e) => e.status === 'ACTIVE')

  return (
    <ResponsiveSheet open={open} onOpenChange={onOpenChange} title="Очередь ожидания" context="waitlist">
      <div className="space-y-4 px-1" data-testid="master-waitlist-sheet">
        <p className="text-sm text-text-muted">
          Клиенты, ждущие свободный слот {dateLabel ? `на ${dateLabel}` : 'на этот день'}. Когда место
          освобождается, мы автоматически предлагаем его первому в очереди.
        </p>

        {isLoading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-text-muted" />
          </div>
        ) : !entries || entries.length === 0 ? (
          <EmptyState
            data-testid="master-waitlist-empty"
            size="inline"
            className="py-8"
            icon={<Users className="h-8 w-8 text-text-placeholder" />}
            title="В очереди на этот день никого нет."
          />
        ) : (
          <ul className="space-y-2" data-testid="master-waitlist-list">
            {entries.map((e) => {
              const expiry = e.status === 'OFFERED' ? offerExpiryLabel(e.offerExpiresAt) : null
              return (
                <Card
                  key={e.id}
                  asChild
                  variant="flat"
                  padding="none"
                  className="flex-row items-center gap-3 rounded-xl p-3"
                >
                <li data-testid="master-waitlist-row">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-tinted text-xs font-semibold text-text-secondary">
                    {e.position}
                  </span>
                  {e.clientAvatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={e.clientAvatarUrl} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" />
                  ) : (
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-medium text-primary">
                      {initials(e.clientName)}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">{e.clientName || 'Клиент'}</p>
                    <p className="truncate text-xs text-text-muted">
                      {e.serviceName} · {windowLabel(e)}
                    </p>
                  </div>
                  {e.status === 'OFFERED' ? (
                    <span
                      className="flex shrink-0 items-center gap-1 rounded-full bg-state-warning/10 px-2 py-1 text-xs font-medium text-state-warning"
                      data-testid="master-waitlist-offered"
                    >
                      <Clock size={11} />
                      {expiry ? `до ${expiry}` : 'предложено'}
                    </span>
                  ) : (
                    <span className="shrink-0 rounded-full bg-surface-tinted px-2 py-1 text-xs font-medium text-text-secondary">
                      ждёт
                    </span>
                  )}
                </li>
                </Card>
              )
            })}
          </ul>
        )}

        {hasActiveWaiters && (
          <Button
            className="w-full"
            onClick={() => offerMutation.mutate()}
            disabled={offerMutation.isPending}
            data-testid="offer-waitlist-btn"
          >
            {offerMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Предложить свободный слот
          </Button>
        )}
      </div>
    </ResponsiveSheet>
  )
}
