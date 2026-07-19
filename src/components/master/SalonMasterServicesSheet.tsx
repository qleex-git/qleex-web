'use client'

import { useState, useEffect, useMemo } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import { Button } from '@/components/ui/button'
import { FormInput } from '@/components/master/MasterForm'
import { useSalonServices } from '@/hooks/useSalonServices'
import { cn } from '@/lib/utils'
import type { SalonMasterData, SalonMasterServicePayload } from '@/lib/api'

interface Assignment {
  salonServiceId: string
  priceOverride: number | null
  durationOverride: number | null
}

interface SalonMasterServicesSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  master: SalonMasterData | null
  onSave: (services: SalonMasterServicePayload[]) => void
  isPending: boolean
}

export function SalonMasterServicesSheet({ open, onOpenChange, master, onSave, isPending }: SalonMasterServicesSheetProps) {
  const { data: catalog = [] } = useSalonServices()
  const activeCatalog = useMemo(() => catalog.filter(s => s.active), [catalog])

  const [assignments, setAssignments] = useState<Map<string, Assignment>>(new Map())
  const [expandedId, setExpandedId] = useState<string | null>(null)

  // Sync from master's current services on open
  useEffect(() => {
    if (!open || !master) return
    const map = new Map<string, Assignment>()
    for (const svc of master.services) {
      if (svc.salonServiceId) {
        map.set(svc.salonServiceId, {
          salonServiceId: svc.salonServiceId,
          priceOverride: svc.priceOverride ?? null,
          durationOverride: svc.durationOverride ?? null,
        })
      }
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sheet-open sync from server
    setAssignments(map)
     
    setExpandedId(null)
  }, [open, master])

  function toggleService(salonServiceId: string) {
    setAssignments(prev => {
      const next = new Map(prev)
      if (next.has(salonServiceId)) {
        next.delete(salonServiceId)
      } else {
        next.set(salonServiceId, { salonServiceId, priceOverride: null, durationOverride: null })
      }
      return next
    })
  }

  function updateOverride(salonServiceId: string, field: 'priceOverride' | 'durationOverride', value: number | null) {
    setAssignments(prev => {
      const next = new Map(prev)
      const entry = next.get(salonServiceId)
      if (entry) next.set(salonServiceId, { ...entry, [field]: value })
      return next
    })
  }

  function handleSave() {
    const payload: SalonMasterServicePayload[] = Array.from(assignments.values()).map(a => ({
      salonServiceId: a.salonServiceId,
      priceOverride: a.priceOverride,
      durationOverride: a.durationOverride,
    }))
    onSave(payload)
  }

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title={`Услуги — ${master?.displayName ?? ''}`}
      context="salon-master-services"
    >
      <div className="space-y-3 px-1">
        {activeCatalog.length === 0 && (
          <div className="text-center py-8">
            <p className="text-[13px] text-muted-foreground">Каталог пуст</p>
            <p className="text-[12px] text-muted-foreground mt-1">Сначала добавьте услуги во вкладке «Услуги»</p>
          </div>
        )}

        {activeCatalog.map(svc => {
          const assigned = assignments.has(svc.id)
          const expanded = expandedId === svc.id && assigned
          const assignment = assignments.get(svc.id)

          return (
            <div
              key={svc.id}
              className={cn(
                'rounded-xl border bg-card overflow-hidden transition-all',
                assigned ? 'border-primary/30' : 'border-border-rest',
              )}
            >
              {/* Checkbox row — the chevron is a sibling of the toggle button, not nested inside it
                  (a <button> inside a <button> is invalid HTML). */}
              <div className="flex w-full items-center gap-3 px-4 py-3">
                <button
                  onClick={() => toggleService(svc.id)}
                  className="flex flex-1 min-w-0 items-center gap-3 text-left"
                >
                  <div className={cn(
                    'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition-colors',
                    assigned ? 'border-primary bg-primary' : 'border-border-rest',
                  )}>
                    {assigned && <Check size={12} className="text-white" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-semibold text-foreground truncate">{svc.title}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {svc.price.toLocaleString('ru-RU')} ₽ · {svc.durationMinutes} мин
                    </p>
                  </div>
                </button>
                {assigned && (
                  <button
                    onClick={(e) => { e.stopPropagation(); setExpandedId(expanded ? null : svc.id) }}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-surface-tinted transition-colors"
                    aria-label="Настроить"
                  >
                    <ChevronDown size={14} className={cn('transition-transform', expanded && 'rotate-180')} />
                  </button>
                )}
              </div>

              {/* Override fields */}
              {expanded && assignment && (
                <div className="border-t border-border-rest/60 px-4 py-3 bg-surface-tinted/30 space-y-2">
                  <p className="text-[11px] font-medium text-muted-foreground">Переопределить для этого мастера (необязательно)</p>
                  <div className="flex gap-3">
                    <div className="flex-1">
                      {/* eslint-disable-next-line jsx-a11y/label-has-for */}
                      <label htmlFor={`override-price-${svc.id}`} className="text-[10px] text-muted-foreground mb-1 block">Цена (₽)</label>
                      <FormInput
                        id={`override-price-${svc.id}`}
                        type="number"
                        min={0}
                        value={assignment.priceOverride ?? ''}
                        onChange={(e) => {
                          const v = e.target.value ? Number(e.target.value) : null
                          updateOverride(svc.id, 'priceOverride', v)
                        }}
                        placeholder={String(svc.price)}
                      />
                    </div>
                    <div className="flex-1">
                      {/* eslint-disable-next-line jsx-a11y/label-has-for */}
                      <label htmlFor={`override-duration-${svc.id}`} className="text-[10px] text-muted-foreground mb-1 block">Длит. (мин)</label>
                      <FormInput
                        id={`override-duration-${svc.id}`}
                        type="number"
                        min={5}
                        step={5}
                        value={assignment.durationOverride ?? ''}
                        onChange={(e) => {
                          const v = e.target.value ? Number(e.target.value) : null
                          updateOverride(svc.id, 'durationOverride', v)
                        }}
                        placeholder={String(svc.durationMinutes)}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )
        })}

        <Button
          className="w-full rounded-xl h-11 font-semibold"
          onClick={handleSave}
          disabled={isPending}
        >
          {isPending ? 'Сохраняем...' : `Сохранить (${assignments.size})`}
        </Button>
      </div>
    </ResponsiveSheet>
  )
}
