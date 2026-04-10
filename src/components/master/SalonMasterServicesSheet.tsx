'use client'

import { useState, useEffect } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import { Button } from '@/components/ui/button'
import { FormInput } from '@/components/master/MasterForm'
import type { SalonMasterData, SalonMasterServicePayload } from '@/lib/api'

interface ServiceRow { name: string; price: number; duration: number }

function emptyRow(): ServiceRow { return { name: '', price: 0, duration: 60 } }

function toRows(master: SalonMasterData | null): ServiceRow[] {
  if (!master?.services.length) return [emptyRow()]
  return master.services.map((s) => ({ name: s.name, price: s.priceKopecks / 100, duration: s.durationMinutes }))
}

interface SalonMasterServicesSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  master: SalonMasterData | null
  onSave: (services: SalonMasterServicePayload[]) => void
  isPending: boolean
}

export function SalonMasterServicesSheet({ open, onOpenChange, master, onSave, isPending }: SalonMasterServicesSheetProps) {
  const [rows, setRows] = useState<ServiceRow[]>([emptyRow()])

  useEffect(() => {
    if (open) setRows(toRows(master))
  }, [open, master])

  function updateRow(idx: number, patch: Partial<ServiceRow>) {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)))
  }

  function removeRow(idx: number) {
    setRows((prev) => {
      const next = prev.filter((_, i) => i !== idx)
      return next.length === 0 ? [emptyRow()] : next
    })
  }

  function handleSave() {
    const valid = rows.filter((r) => r.name.trim() && r.price > 0 && r.duration > 0)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    onSave(valid.map((r) => ({ name: r.name.trim(), priceKopecks: r.price * 100, durationMinutes: r.duration })) as any)
  }

  const canSave = rows.some((r) => r.name.trim() && r.price > 0 && r.duration > 0)

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title={`Услуги — ${master?.displayName ?? ''}`}
      context="salon-master-services"
    >
      <div className="space-y-4 px-1">
        {rows.map((row, idx) => (
          <div key={idx} className="rounded-2xl border border-border-rest bg-white p-3 space-y-2">
            <div className="flex items-center gap-2">
              <FormInput
                value={row.name}
                onChange={(e) => updateRow(idx, { name: e.target.value })}
                placeholder="Название услуги"
                className="flex-1"
              />
              <button
                onClick={() => removeRow(idx)}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-red-50 hover:text-red-600 transition-colors"
                aria-label="Удалить услугу"
              >
                <Trash2 size={14} />
              </button>
            </div>
            <div className="flex gap-2">
              <div className="flex-1">
                <label className="text-[11px] text-muted-foreground mb-1 block">Цена (₽)</label>
                <FormInput
                  type="number"
                  min={0}
                  value={row.price || ''}
                  onChange={(e) => updateRow(idx, { price: Number(e.target.value) })}
                  placeholder="1500"
                />
              </div>
              <div className="flex-1">
                <label className="text-[11px] text-muted-foreground mb-1 block">Длит. (мин)</label>
                <FormInput
                  type="number"
                  min={5}
                  step={5}
                  value={row.duration || ''}
                  onChange={(e) => updateRow(idx, { duration: Number(e.target.value) })}
                  placeholder="60"
                />
              </div>
            </div>
          </div>
        ))}

        <button
          onClick={() => setRows((prev) => [...prev, emptyRow()])}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border-rest py-2.5 text-[12px] font-medium text-muted-foreground hover:border-primary/30 hover:text-foreground transition-colors"
        >
          <Plus size={14} /> Ещё услуга
        </button>

        <Button
          className="w-full rounded-xl h-11 font-semibold"
          onClick={handleSave}
          disabled={!canSave || isPending}
        >
          {isPending ? 'Сохраняем...' : 'Сохранить услуги'}
        </Button>
      </div>
    </ResponsiveSheet>
  )
}
