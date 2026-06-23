'use client'

import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { StarRatingInput } from '@/components/master/StarRatingInput'
import { ClientCardOverviewTab } from '@/components/master/ClientCardOverviewTab'
import { ClientCardNotesTab } from '@/components/master/ClientCardNotesTab'
import { ClientCardVisitsTab } from '@/components/master/ClientCardVisitsTab'
import { ClientCardPhotosTab } from '@/components/master/ClientCardPhotosTab'
import { useClientNote, useUpsertClientNote, useClientReliability } from '@/hooks/useClientCrm'
import { SEGMENT_META, RISK_META } from '@/lib/crm'
import { cn } from '@/lib/utils'
import { useCallback, useState, useRef, useEffect } from 'react'
import { AlertTriangle, CalendarPlus, MessageCircle } from 'lucide-react'
import { isPairChatEnabled } from '@/lib/features'
import { PairChatSheet } from '@/components/shared/PairChatSheet'
import type { MasterClient, ClientSegment, ClientRiskLevel } from '@/types/api'

interface ClientCardSheetProps {
  clientId: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
  client?: MasterClient
  /** C1 «Записать»: open a walk-in pre-filled for this client. When absent, the action is hidden. */
  onBook?: (client: MasterClient) => void
}

export function ClientCardSheet({ clientId, open, onOpenChange, client, onBook }: ClientCardSheetProps) {
  const upsert = useUpsertClientNote()
  // C1 «Написать» — direct pair-chat with this client. Build-time flag; default OFF.
  const pairChatEnabled = isPairChatEnabled()
  const [chatOpen, setChatOpen] = useState(false)
  // feature #1 «Депозит по риску» — no-show reliability signal, lazily fetched while the card is
  // open. Null (→ no badge) when the deposit-risk feature is off (BE-gated) — no separate FE flag.
  const { data: reliability } = useClientReliability(clientId ?? undefined, open)

  const handleRatingChange = useCallback(
    (rating: number | null) => {
      if (!clientId) return
      if (rating != null) {
        upsert.mutate({ clientId, data: { internalRating: rating } })
      } else {
        upsert.mutate({ clientId, data: { clearInternalRating: true } })
      }
    },
    [clientId, upsert],
  )

  if (!clientId || !client) return null

  const segment = SEGMENT_META[client.segment as ClientSegment]
  const risk = RISK_META[client.riskLevel as ClientRiskLevel]

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Карточка клиента"
      context="client-card"
    >
      <div data-testid="client-card-sheet" className="space-y-4">
        {/* Header */}
        <div data-testid="client-card-header" className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Avatar className="h-10 w-10 shrink-0">
                {client.avatarUrl && <AvatarImage src={client.avatarUrl} alt={client.name ?? 'Клиент'} />}
                <AvatarFallback className="bg-primary/10 text-primary text-sm font-semibold">
                  {(client.name ?? 'К').split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <p data-testid="client-card-name" className="text-lg font-semibold">
                {client.name || 'Клиент'}
              </p>
            </div>
            <StarRatingInput
              value={client.internalRating ?? null}
              onChange={handleRatingChange}
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {segment && (
              <Badge
                data-testid="client-card-segment"
                className={cn('text-xs px-2 py-0.5 rounded-md', segment.className)}
              >
                {segment.label}
              </Badge>
            )}
            {risk && client.riskLevel !== 'LOW' && (
              <Badge
                data-testid="client-card-risk"
                className={cn('text-xs px-2 py-0.5 rounded-md', risk.className)}
              >
                Риск: {risk.label}
              </Badge>
            )}
          </div>

          {/* feature #1 «Депозит по риску» — no-show reliability (lazy, BE-flag-gated → absent when
              off). Mirrors the booking-time ClientPicker badge so the signal reads the same here. */}
          {reliability && reliability.reliabilityRisk !== 'LOW' && (
            <div
              data-testid="client-card-reliability"
              className={cn(
                'flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs',
                reliability.reliabilityRisk === 'HIGH' ? 'bg-state-error/5 text-state-error' : 'bg-amber-50 text-amber-700',
              )}
            >
              <AlertTriangle size={13} className="shrink-0" />
              <span>
                {reliability.reliabilityRisk === 'HIGH' ? 'Высокий риск неявки' : 'Средний риск неявки'}
                {reliability.noShowCount > 0 && ` · неявок: ${reliability.noShowCount}`}
                {reliability.lateCancelCount > 0 && ` · отмен: ${reliability.lateCancelCount}`}
                {reliability.recommendedDepositPercent > 0 && ` · депозит ${reliability.recommendedDepositPercent}%`}
              </span>
            </div>
          )}

          {client.referralSource && (
            <p data-testid="client-card-referral" className="text-xs text-text-muted">
              Источник: {client.referralSource}
            </p>
          )}
        </div>

        {/* Primary actions — «Записать» (walk-in pre-filled) + «Написать» (pair-chat, C1).
            «Написать» is behind NEXT_PUBLIC_PAIR_CHAT_ENABLED (default OFF). */}
        {(onBook || pairChatEnabled) && (
          <div className="flex items-center gap-2">
            {onBook && (
              <button
                type="button"
                data-testid="client-card-book"
                onClick={() => onBook(client)}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary/90"
              >
                <CalendarPlus size={16} /> Записать
              </button>
            )}
            {pairChatEnabled && (
              <button
                type="button"
                data-testid="client-card-write"
                onClick={() => setChatOpen(true)}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-primary/30 bg-primary/5 py-2.5 text-sm font-semibold text-primary transition-colors hover:bg-primary/10"
              >
                <MessageCircle size={16} /> Написать
              </button>
            )}
          </div>
        )}

        {pairChatEnabled && (
          <PairChatSheet
            open={chatOpen}
            onOpenChange={setChatOpen}
            title={client.name || 'Клиент'}
            clientId={clientId}
          />
        )}

        {/* Pinned alert — single source of truth for the warning field (was
            duplicated + clobbering across Overview & Notes tabs). Shown before
            every appointment; кросс-таб edits now share one editor. */}
        <ClientCardAlertField clientId={clientId} />

        {/* Tabs */}
        <Tabs defaultValue="overview">
          <TabsList className="w-full">
            <TabsTrigger value="overview">Обзор</TabsTrigger>
            <TabsTrigger value="notes">Заметки</TabsTrigger>
            <TabsTrigger value="visits">Визиты</TabsTrigger>
            <TabsTrigger value="photos">Фото</TabsTrigger>
          </TabsList>

          <TabsContent value="overview">
            <ClientCardOverviewTab clientId={clientId} client={client} />
          </TabsContent>

          <TabsContent value="notes">
            <ClientCardNotesTab clientId={clientId} />
          </TabsContent>

          <TabsContent value="visits">
            <ClientCardVisitsTab clientId={clientId} />
          </TabsContent>

          <TabsContent value="photos">
            <ClientCardPhotosTab clientId={clientId} />
          </TabsContent>
        </Tabs>
      </div>
    </ResponsiveSheet>
  )
}

/**
 * Single, pinned editor for the client's warning/allergy field. Authoritative
 * source is useClientNote (the same fetch the Notes tab used) so there is one
 * value and one debounced writer — the prior design had Overview and Notes each
 * own local state + their own 1500ms timer, last-writer-wins clobbering.
 */
function ClientCardAlertField({ clientId }: { clientId: string }) {
  const { data: note } = useClientNote(clientId)
  const upsert = useUpsertClientNote()

  const serverAlert = note?.alert ?? ''
  const [prevAlert, setPrevAlert] = useState(serverAlert)
  const [value, setValue] = useState(serverAlert)
  if (serverAlert !== prevAlert) { setPrevAlert(serverAlert); setValue(serverAlert) }

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const save = useCallback((text: string) => {
    upsert.mutate({ clientId, data: text ? { alert: text } : { clearAlert: true } })
  }, [clientId, upsert])

  const handleChange = useCallback((text: string) => {
    setValue(text)
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => save(text), 1500)
  }, [save])

  useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current) }, [])

  return (
    <div data-testid="client-card-alert">
      {/* eslint-disable-next-line jsx-a11y/label-has-for */}
      <label htmlFor="client-card-alert-input" className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-state-error/80">
        <AlertTriangle size={11} /> Предупреждение
      </label>
      <textarea
        id="client-card-alert-input"
        aria-label="Предупреждение"
        data-testid="alert-textarea"
        className="min-h-[56px] w-full resize-none rounded-lg border border-state-error/20 bg-state-error/5 px-3 py-2 text-[13px] focus:outline-none focus:ring-1 focus:ring-state-error/30"
        rows={2}
        maxLength={500}
        placeholder="Аллергия, противопоказания, важные заметки..."
        value={value}
        onChange={(e) => handleChange(e.target.value)}
        onBlur={() => {
          // Only flush if there's a pending (un-debounced) edit. Comparing
          // against the possibly-stale serverAlert could fire a duplicate save.
          if (timerRef.current) {
            clearTimeout(timerRef.current)
            timerRef.current = null
            save(value)
          }
        }}
      />
    </div>
  )
}
