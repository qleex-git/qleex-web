'use client'

import { useState } from 'react'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useCreateTimeBlock } from '@/hooks/useTimeBlocks'
import { toast } from 'sonner'

interface TimeBlockSheetProps {
  open: boolean
  onOpenChange: (v: boolean) => void
  date: string // ISO date like "2025-06-15"
}

export function TimeBlockSheet({ open, onOpenChange, date }: TimeBlockSheetProps) {
  const [startTime, setStartTime] = useState('12:00')
  const [endTime, setEndTime] = useState('13:00')
  const [reason, setReason] = useState('')
  const create = useCreateTimeBlock()

  function handleCreate() {
    const startsAt = new Date(`${date}T${startTime}:00`).toISOString()
    const endsAt = new Date(`${date}T${endTime}:00`).toISOString()
    if (endsAt <= startsAt) {
      toast.error('Время окончания должно быть после начала')
      return
    }
    create.mutate(
      { startsAt, endsAt, reason: reason.trim() || undefined },
      { onSuccess: () => { onOpenChange(false); setReason('') } },
    )
  }

  return (
    <ResponsiveSheet open={open} onOpenChange={onOpenChange} title="Заблокировать время" context="time-block-create">
      <div className="space-y-4 p-4">
        <p className="text-sm text-muted-foreground">Заблокируйте время, когда вы недоступны</p>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Начало</label>
            <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="rounded-xl" />
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Конец</label>
            <Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className="rounded-xl" />
          </div>
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-medium">Причина <span className="text-muted-foreground/60">(необязательно)</span></label>
          <Input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Обед, личные дела..."
            maxLength={100}
            className="rounded-xl"
          />
        </div>
        <Button className="w-full rounded-xl" onClick={handleCreate} disabled={create.isPending}>
          {create.isPending ? 'Сохраняем...' : 'Заблокировать'}
        </Button>
      </div>
    </ResponsiveSheet>
  )
}
