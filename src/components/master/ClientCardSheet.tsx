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
import { useUpsertClientNote } from '@/hooks/useClientCrm'
import { SEGMENT_META, RISK_META } from '@/lib/crm'
import { cn } from '@/lib/utils'
import { useCallback } from 'react'
import type { MasterClient, ClientSegment, ClientRiskLevel } from '@/types/api'

interface ClientCardSheetProps {
  clientId: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
  client?: MasterClient
}

export function ClientCardSheet({ clientId, open, onOpenChange, client }: ClientCardSheetProps) {
  const upsert = useUpsertClientNote()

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

          {client.referralSource && (
            <p data-testid="client-card-referral" className="text-xs text-text-muted">
              Источник: {client.referralSource}
            </p>
          )}
        </div>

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
