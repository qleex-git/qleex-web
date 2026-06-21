'use client'

import { useState } from 'react'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { TimeInput } from '@/components/master/TimeInput'
import { useAddToWaitlist, useClaimWaitlist, useRemoveFromWaitlist, useWaitlist } from '@/hooks/useWaitlist'
import { Loader2 } from 'lucide-react'

interface WaitlistSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  masterId: string
  masterDisplayName: string
  serviceId: string
  serviceName: string
  desiredDate: string
}

export function WaitlistSheet({
  open,
  onOpenChange,
  masterId,
  masterDisplayName,
  serviceId,
  serviceName,
  desiredDate,
}: WaitlistSheetProps) {
  const { data: entries } = useWaitlist()
  const addMutation = useAddToWaitlist()
  const removeMutation = useRemoveFromWaitlist()
  const claimMutation = useClaimWaitlist()

  const existingEntry = entries?.find(
    (e) => e.masterId === masterId && e.serviceId === serviceId && e.desiredDate === desiredDate,
  )

  const [timeFrom, setTimeFrom] = useState('')
  const [timeTo, setTimeTo] = useState('')

  const handleJoin = () => {
    addMutation.mutate(
      {
        masterId,
        serviceId,
        desiredDate,
        ...(timeFrom && timeTo ? { desiredTimeFrom: timeFrom, desiredTimeTo: timeTo } : {}),
      },
      { onSuccess: () => onOpenChange(false) },
    )
  }

  const handleLeave = () => {
    if (!existingEntry) return
    removeMutation.mutate(existingEntry.id, { onSuccess: () => onOpenChange(false) })
  }

  const isLoading = addMutation.isPending || removeMutation.isPending

  return (
    <ResponsiveSheet open={open} onOpenChange={onOpenChange} title="Очередь на слот" context="waitlist">
      <div className="space-y-4 px-1">
        <div className="space-y-1 text-sm">
          <p>
            <span className="text-text-muted">Мастер:</span> {masterDisplayName}
          </p>
          <p>
            <span className="text-text-muted">Услуга:</span> {serviceName}
          </p>
          <p>
            <span className="text-text-muted">Дата:</span> {desiredDate}
          </p>
        </div>

        {existingEntry ? (
          <div className="space-y-3">
            <p className="text-sm font-medium text-primary">Вы в очереди</p>
            {existingEntry.status === 'OFFERED' && existingEntry.offerExpiresAt && (
              <div className="space-y-2 rounded-lg bg-amber-50 p-3" data-testid="waitlist-offer">
                <p className="text-sm font-medium text-amber-700">Освободился слот — успейте занять!</p>
                <Button
                  className="w-full"
                  onClick={() => claimMutation.mutate(existingEntry.id, { onSuccess: () => onOpenChange(false) })}
                  disabled={claimMutation.isPending}
                  data-testid="waitlist-claim"
                >
                  {claimMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Забронировать слот
                </Button>
              </div>
            )}
            <Button variant="outline" className="w-full" onClick={handleLeave} disabled={isLoading}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Покинуть очередь
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-text-muted">
              Нет свободных слотов. Встаньте в очередь — мы уведомим, когда появится место.
            </p>
            <div className="grid grid-cols-2 gap-3">
              {/* TimeInput is the canonical 24h-format picker used on the
                  schedule page. Native <input type="time"> rendered as 12h
                  on some iOS Safari / non-WebKit locales even with our
                  AM/PM-hiding CSS, so every time selector on the client
                  surface now goes through this single component. */}
              <div>
                <Label className="text-xs">С (необяз.)</Label>
                <div className="mt-1">
                  <TimeInput
                    value={timeFrom}
                    onChange={setTimeFrom}
                    aria-label="Желаемое время, с"
                  />
                </div>
              </div>
              <div>
                <Label className="text-xs">До (необяз.)</Label>
                <div className="mt-1">
                  <TimeInput
                    value={timeTo}
                    onChange={setTimeTo}
                    aria-label="Желаемое время, до"
                  />
                </div>
              </div>
            </div>
            <Button className="w-full" onClick={handleJoin} disabled={isLoading}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Встать в очередь
            </Button>
          </div>
        )}
      </div>
    </ResponsiveSheet>
  )
}
