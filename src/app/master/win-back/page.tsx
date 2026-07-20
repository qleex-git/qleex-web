'use client'

import { useCallback, useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import { useQuery } from '@tanstack/react-query'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { useInfiniteClients } from '@/hooks/useClientCrm'
import { useRetentionSummary, useRemindAll } from '@/hooks/useRetention'
import { mastersApi } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { UserRoundCheck, Loader2, Send, ChevronRight } from 'lucide-react'
import { formatDateShort } from '@/lib/format'
import { EmptyState } from '@/components/shared/EmptyState'
import type { MasterClient } from '@/types/api'

const ClientCardSheet = dynamic(
  () => import('@/components/master/ClientCardSheet').then((m) => ({ default: m.ClientCardSheet })),
  { ssr: false },
)
const WalkInBookingSheet = dynamic(
  () => import('@/components/master/calendar/WalkInBookingSheet').then((m) => ({ default: m.WalkInBookingSheet })),
  { ssr: false },
)

/**
 * «Возврат клиентов» — the master-facing win-back surface over the existing rebook engine:
 * shows recovered ₽ + at-risk count, a one-tap «Напомнить всем», and the lapsed-client list
 * (tap a row → ClientCardSheet with «Записать»/«Написать», reusing the CRM card).
 */
export default function WinBackPage() {
  const isReady = useRequireAuth()
  const summary = useRetentionSummary(30, isReady)
  const remind = useRemindAll()
  const clients = useInfiniteClients(
    useMemo(() => ({ segment: 'LAPSED' as const, sort: 'LAST_VISIT_DESC' as const }), []),
  )

  const { data: profile } = useQuery({
    queryKey: ['master', 'me'],
    queryFn: () => mastersApi.getMyProfile().then((r) => r.data.data),
    staleTime: 30_000,
    retry: false,
    enabled: isReady,
  })
  const walkInServices = useMemo(() => profile?.services ?? [], [profile?.services])

  const [selectedClient, setSelectedClient] = useState<MasterClient | null>(null)
  const [cardOpen, setCardOpen] = useState(false)
  const [walkInClient, setWalkInClient] = useState<MasterClient | null>(null)
  // Stabilise the preset object so an inline literal doesn't re-fire WalkInBookingSheet's reset
  // effect on every parent re-render (LAPSED query refetch) and wipe in-progress edits.
  const walkInPreset = useMemo(
    () => (walkInClient ? { clientId: walkInClient.clientId, name: walkInClient.name, lastServiceId: walkInClient.lastServiceId ?? undefined } : null),
    [walkInClient],
  )
  const [walkInOpen, setWalkInOpen] = useState(false)
  const [walkInTime, setWalkInTime] = useState<Date | null>(null)

  const openCard = useCallback((c: MasterClient) => { setSelectedClient(c); setCardOpen(true) }, [])
  const handleBook = useCallback((c: MasterClient) => {
    setCardOpen(false)
    setWalkInClient(c)
    setWalkInTime(new Date())
    setWalkInOpen(true)
  }, [])

  const rows = useMemo(() => clients.data?.pages.flatMap((p) => p.content) ?? [], [clients.data])

  if (!isReady) return null

  const s = summary.data
  const atRisk = s?.atRiskCount ?? 0

  return (
    <div className="mx-auto max-w-2xl px-3 pt-8 pb-8 sm:px-6">
      <h1 className="mb-1 flex items-center gap-2 px-1 font-display text-2xl font-semibold text-foreground">
        <UserRoundCheck className="size-6 text-primary" /> Возврат клиентов
      </h1>
      <p className="mb-4 px-1 text-sm text-text-muted">Qleex сам возвращает клиентов, которые давно не были</p>

      {/* Recovered-revenue card */}
      <div className="mb-4 rounded-2xl bg-primary/5 p-4" data-testid="winback-summary">
        <p className="text-xs font-medium uppercase tracking-wide text-primary/80">Вернули за 30 дней</p>
        <p className="mt-1 text-3xl font-bold text-foreground" data-testid="winback-recovered">
          {(s?.recoveredRubles ?? 0).toLocaleString('ru-RU')} ₽
        </p>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-muted">
          <span>{s?.recoveredCount ?? 0} вернувшихся записей</span>
          <span>{s?.sentCount ?? 0} напоминаний отправлено</span>
          <span>{atRisk} в зоне риска</span>
        </div>
      </div>

      {/* One-tap bulk remind */}
      <Button
        className="mb-5 w-full rounded-xl"
        onClick={() => remind.mutate()}
        disabled={atRisk === 0 || remind.isPending}
        data-testid="winback-remind-all"
      >
        {remind.isPending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
        {atRisk > 0 ? `Напомнить всем (${atRisk})` : 'Сейчас некому напоминать'}
      </Button>

      {/* At-risk client list */}
      <p className="mb-2 px-1 text-sm font-medium text-foreground">Давно не были</p>
      {clients.isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="size-6 animate-spin text-text-muted" /></div>
      ) : rows.length === 0 ? (
        <EmptyState
          size="inline"
          data-testid="winback-empty"
          title="Нет клиентов в зоне риска — все на связи 🎉"
        />
      ) : (
        <div className="divide-y divide-border" data-testid="winback-list">
          {rows.map((c) => (
            <button
              key={c.clientId}
              type="button"
              onClick={() => openCard(c)}
              className="flex w-full items-center justify-between gap-3 py-3 text-left transition-colors hover:bg-surface-tinted"
              data-testid="winback-row"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-foreground">{c.name || 'Клиент'}</p>
                <p className="text-xs text-text-muted">
                  {c.lastVisitAt ? `Был(а): ${formatDateShort(c.lastVisitAt)}` : 'Нет визитов'}
                  {typeof c.overdueByDays === 'number' && c.overdueByDays > 0 ? ` · просрочка ${c.overdueByDays} дн` : ''}
                </p>
              </div>
              <ChevronRight className="size-4 shrink-0 text-text-muted" />
            </button>
          ))}
        </div>
      )}
      {clients.hasNextPage && (
        <div className="flex justify-center py-4">
          <Button variant="ghost" size="sm" onClick={() => clients.fetchNextPage()} disabled={clients.isFetchingNextPage}>
            {clients.isFetchingNextPage ? <Loader2 className="size-4 animate-spin" /> : 'Показать ещё'}
          </Button>
        </div>
      )}

      {selectedClient && (
        <ClientCardSheet
          clientId={selectedClient.clientId}
          client={selectedClient}
          open={cardOpen}
          onOpenChange={setCardOpen}
          onBook={handleBook}
        />
      )}
      {walkInClient && (
        <WalkInBookingSheet
          open={walkInOpen}
          onOpenChange={setWalkInOpen}
          startsAt={walkInTime}
          services={walkInServices}
          presetClient={walkInPreset}
        />
      )}
    </div>
  )
}
