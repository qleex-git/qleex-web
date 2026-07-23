'use client'

import { useState, useMemo, useEffect } from 'react'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import { useWalkInBooking } from '@/hooks/useWalkIn'
import { useSalonMasters } from '@/hooks/useSalonMasters'
import { useSalonResources } from '@/hooks/useSalonResources'
import { useInvalidateSalonCalendar } from '@/hooks/useSalonCalendarBookings'
import { format } from 'date-fns'
import { ru } from 'date-fns/locale'
import { Loader2, User, Scissors, DoorOpen } from 'lucide-react'
import { TimeInput } from '@/components/master/TimeInput'
import { ClientPicker, type SelectedClient } from './ClientPicker'
import { cn } from '@/lib/utils'
import type { SalonMasterData } from '@/lib/api'

interface QuickAddBookingSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Pre-filled start time from calendar click */
  startsAt: Date | null
  /** Pre-filled salon master from clicked column (null = unassigned) */
  salonMasterId: string | null
  /** Pre-filled salon resource (room/equipment) from a clicked resource column (null = none) */
  salonResourceId?: string | null
  /**
   * Salon owner's master profile ID. No longer used since T0.4 — the walk-in path derives the
   * booking's master from the authenticated owner — but kept for caller compatibility.
   */
  masterId: string
}

/**
 * Salon-owner quick-add (salon calendar). T0.4: the picked client is now actually recorded — it
 * submits through the walk-in path ({@link useWalkInBooking}) with `salonMasterId`, find-or-creating
 * a phone-stub for new clients via the shared {@link ClientPicker}. Previously it used `createBooking`,
 * which forced the client to the authenticated owner and silently dropped the selection.
 */
export function QuickAddBookingSheet({
  open,
  onOpenChange,
  startsAt,
  salonMasterId,
  salonResourceId = null,
}: QuickAddBookingSheetProps) {
  const walkIn = useWalkInBooking()
  const invalidate = useInvalidateSalonCalendar()
  const { data: masters = [] } = useSalonMasters()
  const { data: resources = [] } = useSalonResources()

  // Only active resources are pickable for a new booking.
  const activeResources = useMemo(() => resources.filter((r) => r.active), [resources])

  // Form state
  const [selected, setSelected] = useState<SelectedClient | null>(null)
  const [selectedServiceId, setSelectedServiceId] = useState<string | null>(null)
  const [selectedMasterId, setSelectedMasterId] = useState<string | null>(salonMasterId)
  const [selectedResourceId, setSelectedResourceId] = useState<string | null>(salonResourceId)
  const [time, setTime] = useState(startsAt ? format(startsAt, 'HH:mm') : '10:00')

  // Sync form state when props change (e.g., clicking a different empty slot).
  // The sheet stays mounted across slot selections, so props drive a full reset here.
  /* eslint-disable react-hooks/set-state-in-effect -- prop-driven sheet reset */
  useEffect(() => {
    if (!open) return // only (re)seed while the sheet is open; ignore background prop churn
    setSelectedMasterId(salonMasterId)
    setSelectedResourceId(salonResourceId)
    setTime(startsAt ? format(startsAt, 'HH:mm') : '10:00')
    setSelectedServiceId(null)
    setSelected(null)
  }, [open, startsAt, salonMasterId, salonResourceId])
  /* eslint-enable react-hooks/set-state-in-effect */

  // Services for selected master
  const selectedMaster = useMemo(
    () => masters.find((m: SalonMasterData) => m.id === selectedMasterId),
    [masters, selectedMasterId],
  )
  const services = selectedMaster?.services ?? []

  // Selected service for duration display
  const selectedService = services.find((s: { id?: string }) => s.id === selectedServiceId)

  // Compute ISO startsAt from date + time input
  const computedStartsAt = useMemo(() => {
    if (!startsAt || !time) return null
    const parts = time.split(':').map(Number)
    const h = parts[0] ?? NaN
    const m = parts[1] ?? 0
    if (isNaN(h) || isNaN(m)) return null
    const d = new Date(startsAt)
    d.setHours(h, m, 0, 0)
    return d.toISOString()
  }, [startsAt, time])

  // A walk-in always records a client (existing CRM id or a new phone-stub).
  const canSubmit = !!selectedServiceId && !!computedStartsAt && !!selected && !walkIn.isPending

  function handleSubmit() {
    if (!canSubmit || !computedStartsAt || !selectedServiceId || !selected) return
    // Defence-in-depth: a new client must carry a phone OR a name — never POST an identifier-less stub.
    if (selected.kind === 'new' && !selected.phone && !selected.name?.trim()) return
    const base = {
      serviceId: selectedServiceId,
      startsAt: computedStartsAt,
      ...(selectedMasterId ? { salonMasterId: selectedMasterId } : {}),
      ...(selectedResourceId ? { salonResourceId: selectedResourceId } : {}),
    }
    const payload = selected.kind === 'existing'
      ? { ...base, clientId: selected.clientId }
      : { ...base, clientName: selected.name?.trim() || undefined, clientPhone: selected.phone }
    walkIn.mutate(payload, {
      onSuccess: () => {
        invalidate()
        onOpenChange(false)
        resetForm()
      },
    })
  }

  function resetForm() {
    setSelected(null)
    setSelectedServiceId(null)
    setSelectedMasterId(salonMasterId)
    setSelectedResourceId(salonResourceId)
    setTime(startsAt ? format(startsAt, 'HH:mm') : '10:00')
  }

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={(v) => {
        if (!v) resetForm()
        onOpenChange(v)
      }}
      title="Быстрая запись"
      context="quick-add-booking"
    >
      <div className="space-y-4 py-2">
        {/* Time */}
        <div className="space-y-1.5">
          {/* eslint-disable-next-line jsx-a11y/label-has-for -- TimeInput forwards id to native input; rule cannot traverse custom components */}
          <label htmlFor="quick-booking-time" className="text-xs font-medium text-text-muted block">
            Время
            <div className="flex items-center gap-2 mt-1.5">
              <TimeInput
                id="quick-booking-time"
                value={time}
                onChange={setTime}
                step={15}
                aria-label="Время записи"
              />
              {startsAt && (
                <span className="text-xs text-muted-foreground">
                  {format(startsAt, 'd MMMM, EEEE', { locale: ru })}
                </span>
              )}
            </div>
          </label>
        </div>

        {/* Salon Master */}
        <div className="space-y-1.5">
          <label htmlFor="quick-booking-master" className="text-xs font-medium text-text-muted flex items-center gap-1 block">
            <Scissors size={12} /> Мастер
            <select
              id="quick-booking-master"
              value={selectedMasterId ?? '__unassigned__'}
              onChange={(e) => {
                const v = e.target.value === '__unassigned__' ? null : e.target.value
                setSelectedMasterId(v)
                setSelectedServiceId(null) // reset service when master changes
              }}
              className="mt-1.5 w-full rounded-lg border border-border-rest bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring appearance-none cursor-pointer"
            >
              <option value="__unassigned__">Не назначен</option>
              {masters.map((m: SalonMasterData) => (
                <option key={m.id} value={m.id}>{m.displayName}</option>
              ))}
            </select>
          </label>
        </div>

        {/* Service */}
        <div className="space-y-1.5">
          {/* eslint-disable-next-line jsx-a11y/label-has-for -- select is inside a JSX ternary; the htmlFor+id association is correct at runtime */}
          <label htmlFor="quick-booking-service" className="text-xs font-medium text-text-muted block">
            Услуга
            {selectedMasterId && services.length > 0 ? (
              <select
                id="quick-booking-service"
                value={selectedServiceId ?? ''}
                onChange={(e) => setSelectedServiceId(e.target.value || null)}
                className="mt-1.5 w-full rounded-lg border border-border-rest bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring appearance-none cursor-pointer"
              >
                <option value="">Выберите услугу</option>
                {services.map((s: { id?: string; name: string; price: number; durationMinutes: number }) => (
                  <option key={s.id} value={s.id!}>
                    {s.name} — {s.durationMinutes} мин · {s.price} ₽
                  </option>
                ))}
              </select>
            ) : selectedMasterId ? (
              <p className="mt-1.5 text-sm text-muted-foreground">Нет услуг у мастера</p>
            ) : (
              <p className="mt-1.5 text-sm text-muted-foreground">Выберите мастера</p>
            )}
          </label>
          {selectedService && (
            <p className="text-xs text-muted-foreground">
              Длительность: {selectedService.durationMinutes} мин
            </p>
          )}
        </div>

        {/* Resource (room / equipment) — optional. Owner-only concept; clients never pick one. */}
        {activeResources.length > 0 && (
          <div className="space-y-1.5">
            <label htmlFor="quick-booking-resource" className="text-xs font-medium text-text-muted flex items-center gap-1 block">
              <DoorOpen size={12} /> Ресурс
              <select
                id="quick-booking-resource"
                value={selectedResourceId ?? '__none__'}
                onChange={(e) => setSelectedResourceId(e.target.value === '__none__' ? null : e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-border-rest bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring appearance-none cursor-pointer"
              >
                <option value="__none__">Без ресурса</option>
                {activeResources.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}{r.kind === 'EQUIPMENT' ? ' · оборудование' : ''}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}

        {/* Client — shared picker (existing search + new-by-phone + dup-detection). T0.4: required. */}
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-text-muted flex items-center gap-1">
            <User size={12} /> Клиент
          </p>
          <ClientPicker key={startsAt?.getTime() ?? 'quick-new'} selected={selected} onSelect={setSelected} />
        </div>

        {/* Submit */}
        <button
          type="button"
          onClick={handleSubmit}
          disabled={!canSubmit}
          className={cn(
            'w-full rounded-xl py-3 text-sm font-semibold transition-colors',
            canSubmit
              ? 'bg-primary text-white hover:bg-primary/90'
              : 'bg-surface-tinted text-muted-foreground cursor-not-allowed',
          )}
        >
          {walkIn.isPending ? (
            <Loader2 size={16} className="mx-auto animate-spin" />
          ) : (
            'Создать запись'
          )}
        </button>
      </div>
    </ResponsiveSheet>
  )
}
