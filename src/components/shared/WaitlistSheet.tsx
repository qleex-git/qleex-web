'use client'

import { useState } from 'react'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { useAddToWaitlist, useRemoveFromWaitlist, useWaitlist } from '@/hooks/useWaitlist'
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
            <span className="text-muted-foreground">Мастер:</span> {masterDisplayName}
          </p>
          <p>
            <span className="text-muted-foreground">Услуга:</span> {serviceName}
          </p>
          <p>
            <span className="text-muted-foreground">Дата:</span> {desiredDate}
          </p>
        </div>

        {existingEntry ? (
          <div className="space-y-3">
            <p className="text-sm font-medium text-primary">Вы в очереди</p>
            {existingEntry.status === 'OFFERED' && existingEntry.offerExpiresAt && (
              <p className="text-sm text-amber-600">
                Есть свободный слот! Запишитесь скорее.
              </p>
            )}
            <Button variant="outline" className="w-full" onClick={handleLeave} disabled={isLoading}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Покинуть очередь
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Нет свободных слотов. Встаньте в очередь — мы уведомим, когда появится место.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="wl-from" className="text-xs">С (необяз.)</Label>
                <input
                  id="wl-from"
                  type="time"
                  value={timeFrom}
                  onChange={(e) => setTimeFrom(e.target.value)}
                  className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
                />
              </div>
              <div>
                <Label htmlFor="wl-to" className="text-xs">До (необяз.)</Label>
                <input
                  id="wl-to"
                  type="time"
                  value={timeTo}
                  onChange={(e) => setTimeTo(e.target.value)}
                  className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
                />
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
