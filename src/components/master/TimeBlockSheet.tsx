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
  // F2 — optional injected mutation. When provided, the sheet uses it
  // instead of the personal-master `useCreateTimeBlock` default. Lets the
  // /master/salon/[id] page route block creation through the salon-master
  // variant (which hits a different backend endpoint). Without this hook,
  // that page was calling `useCreateSalonMasterTimeBlock(smId)` but
  // discarding the result — creating personal-master blocks instead of
  // salon-master ones.
  onCreate?: (data: { startsAt: string; endsAt: string; reason?: string }, options?: { onSuccess?: () => void }) => void
  isCreating?: boolean
}

export function TimeBlockSheet({
  open, onOpenChange, date, existingBlocks = [], onDelete, isDeleting,
  onCreate, isCreating,
}: TimeBlockSheetProps) {
  const [startTime, setStartTime] = useState('12:00')
  const [endTime, setEndTime] = useState('13:00')
  const [reason, setReason] = useState('')
  // F2 — use injected mutation if provided, else fall back to the personal-
  // master default for /master/schedule callers.
  const defaultCreate = useCreateTimeBlock()
  const mutate = onCreate ?? defaultCreate.mutate
  const pending = isCreating ?? defaultCreate.isPending

  function handleCreate() {
    const startsAt = new Date(`${date}T${startTime}:00`).toISOString()
    const endsAt = new Date(`${date}T${endTime}:00`).toISOString()
    if (endsAt <= startsAt) {
      toast.error('Время окончания должно быть после начала')
      return
    }
    mutate(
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
              {/* eslint-disable-next-line jsx-a11y/label-has-for -- TimeInput forwards id to native input; rule cannot traverse custom components */}
              <label htmlFor="time-block-start" className="text-[13px] font-semibold text-foreground block">
                Начало
                <TimeInput id="time-block-start" value={startTime} onChange={setStartTime} aria-label="Время начала" />
              </label>
            </div>
            <div className="space-y-1.5">
              {/* eslint-disable-next-line jsx-a11y/label-has-for -- TimeInput forwards id to native input; rule cannot traverse custom components */}
              <label htmlFor="time-block-end" className="text-[13px] font-semibold text-foreground block">
                Конец
                <TimeInput id="time-block-end" value={endTime} onChange={setEndTime} aria-label="Время окончания" />
              </label>
            </div>
          </div>
          <div className="space-y-1.5">
            {/* eslint-disable-next-line jsx-a11y/label-has-for -- shadcn Input forwards id to native input; rule cannot traverse custom components */}
            <label htmlFor="time-block-reason" className="text-[13px] font-semibold text-foreground block">
              Причина <span className="text-muted-foreground/60 font-normal">(необязательно)</span>
              <Input
                id="time-block-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Обед, личные дела..."
                maxLength={100}
                className="mt-1.5 rounded-xl"
              />
            </label>
          </div>
          <Button className="w-full rounded-xl h-11 font-semibold" onClick={handleCreate} disabled={pending}>
            {pending ? 'Сохраняем...' : 'Заблокировать'}
          </Button>
        </div>
      </div>
    </ResponsiveSheet>
  )
}
