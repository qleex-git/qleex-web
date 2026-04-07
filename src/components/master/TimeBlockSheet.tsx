'use client'

import { useState } from 'react'
import { Clock, Trash2 } from 'lucide-react'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { TimeInput } from '@/components/master/TimeInput'
import { useCreateTimeBlock } from '@/hooks/useTimeBlocks'
import { toast } from 'sonner'
import type { TimeBlock } from '@/types/api'

function formatBlockTime(iso: string) {
  return new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
}

interface TimeBlockSheetProps {
  open: boolean
  onOpenChange: (v: boolean) => void
  date: string
  existingBlocks?: TimeBlock[]
  onDelete?: (id: string) => void
  isDeleting?: boolean
}

export function TimeBlockSheet({ open, onOpenChange, date, existingBlocks = [], onDelete, isDeleting }: TimeBlockSheetProps) {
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
      { onSuccess: () => { setReason(''); setStartTime('12:00'); setEndTime('13:00') } },
    )
  }

  const dateLabel = date
    ? new Date(date + 'T00:00:00').toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })
    : ''

  return (
    <ResponsiveSheet open={open} onOpenChange={onOpenChange} title={`Блокировка — ${dateLabel}`} context="time-block-create">
      <div className="space-y-5 p-4">

        {/* Existing blocks for this date */}
        {existingBlocks.length > 0 && (
          <div className="space-y-2">
            <p className="text-[13px] font-semibold text-foreground">Заблокировано</p>
            {existingBlocks.map((block) => (
              <div key={block.id} className="flex items-center gap-3 rounded-xl border border-amber-400/30 bg-amber-50/60 px-3 py-2.5">
                <Clock size={14} className="shrink-0 text-amber-600/70" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground">
                    {formatBlockTime(block.startsAt)} — {formatBlockTime(block.endsAt)}
                  </p>
                  {block.reason && <p className="text-xs text-muted-foreground truncate">{block.reason}</p>}
                </div>
                {onDelete && (
                  <button
                    onClick={() => onDelete(block.id)}
                    disabled={isDeleting}
                    className="shrink-0 rounded-lg p-1.5 text-muted-foreground hover:text-state-error hover:bg-state-error/10 transition-colors"
                    aria-label="Удалить блокировку"
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Add new block */}
        <div className="space-y-3">
          {existingBlocks.length > 0 && (
            <p className="text-[13px] font-semibold text-foreground">Добавить ещё</p>
          )}
          {existingBlocks.length === 0 && (
            <p className="text-sm text-muted-foreground">Заблокируйте время, когда вы недоступны</p>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-[13px] font-semibold text-foreground">Начало</label>
              <TimeInput value={startTime} onChange={setStartTime} aria-label="Время начала" />
            </div>
            <div className="space-y-1.5">
              <label className="text-[13px] font-semibold text-foreground">Конец</label>
              <TimeInput value={endTime} onChange={setEndTime} aria-label="Время окончания" />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-[13px] font-semibold text-foreground">Причина <span className="text-muted-foreground/60 font-normal">(необязательно)</span></label>
            <Input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Обед, личные дела..."
              maxLength={100}
              className="rounded-xl"
            />
          </div>
          <Button className="w-full rounded-xl h-11 font-semibold" onClick={handleCreate} disabled={create.isPending}>
            {create.isPending ? 'Сохраняем...' : 'Заблокировать'}
          </Button>
        </div>
      </div>
    </ResponsiveSheet>
  )
}
