'use client'

import { useEffect, useId, useMemo, useState } from 'react'
import { format } from 'date-fns'
import { ru } from 'date-fns/locale'
import { CalendarIcon, ChevronDown, Loader2, X } from 'lucide-react'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import { Calendar } from '@/components/ui/calendar'
import { TimeInput } from '@/components/master/TimeInput'
import { useWalkInBooking } from '@/hooks/useWalkIn'
import { ClientPicker, type SelectedClient } from './ClientPicker'
import { cn } from '@/lib/utils'
import type { MasterService } from '@/types/api'

interface WalkInBookingSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Pre-filled start time from a slot tap / idle-gap "Fill". */
  startsAt: Date | null
  /** The master's own bookable services. */
  services: MasterService[]
  /** C1 «Записать»: pre-select this client (from the client card) + their last service. */
  presetClient?: { clientId: string; name?: string; lastServiceId?: string } | null
}

/**
 * Solo-master walk-in quick-add (B6). The client is physically present: pick an existing client
 * or enter a phone (+ optional name) that find-or-creates a stub — both via the shared
 * {@link ClientPicker} (T0.4). Picking a returning client pre-selects their last service → a
 * returning walk-in in a few taps.
 */
export function WalkInBookingSheet({ open, onOpenChange, startsAt, services, presetClient }: WalkInBookingSheetProps) {
  const walkIn = useWalkInBooking()

  const [time, setTime] = useState('10:00')
  // Editable booking date — seeded from the tapped slot (or today for the «Новая запись» button),
  // then freely changeable via the calendar popover so the master can re-date without re-opening.
  const [date, setDate] = useState<Date>(() => startsAt ?? new Date())
  const [datePickerOpen, setDatePickerOpen] = useState(false)
  const [serviceId, setServiceId] = useState<string | null>(null)
  const [additionalServiceIds, setAdditionalServiceIds] = useState<string[]>([])
  const [selected, setSelected] = useState<SelectedClient | null>(null)
  const [notifyClient, setNotifyClient] = useState(false)

  // Full reset whenever a new slot opens the sheet (it stays mounted across taps).
  // A presetClient (C1 «Записать» from the client card) pre-selects the client + their
  // last service so the master just confirms the time.
  /* eslint-disable react-hooks/set-state-in-effect -- prop-driven sheet reset */
  useEffect(() => {
    if (!open) return // only (re)seed while the sheet is open; ignore background prop churn
    setTime(startsAt ? format(startsAt, 'HH:mm') : '10:00')
    setDate(startsAt ?? new Date())
    setDatePickerOpen(false)
    setNotifyClient(false)
    setAdditionalServiceIds([])
    if (presetClient) {
      setSelected({ kind: 'existing', clientId: presetClient.clientId, name: presetClient.name ?? 'Клиент', lastServiceId: presetClient.lastServiceId })
      setServiceId(presetClient.lastServiceId && services.some((s) => s.id === presetClient.lastServiceId) ? presetClient.lastServiceId : null)
    } else {
      setSelected(null)
      setServiceId(null)
    }
  }, [open, startsAt, presetClient, services])
  /* eslint-enable react-hooks/set-state-in-effect */

  const computedStartsAt = useMemo(() => {
    const [h, m] = time.split(':').map(Number)
    if (h == null || Number.isNaN(h)) return null
    const d = new Date(date)
    d.setHours(h, m ?? 0, 0, 0)
    return d.toISOString()
  }, [date, time])

  // T0.5 — combo walk-in: a primary service + optional additional services. The backend already
  // accepts additionalServiceIds (ServiceBundleResolver sums duration + price).
  const chosenServices = useMemo(() => {
    const ids = [serviceId, ...additionalServiceIds].filter((x): x is string => !!x)
    return ids.map((id) => services.find((s) => s.id === id)).filter((s): s is MasterService => !!s)
  }, [serviceId, additionalServiceIds, services])
  const availableToAdd = useMemo(
    () => services.filter((s) => s.id !== serviceId && !additionalServiceIds.includes(s.id)),
    [services, serviceId, additionalServiceIds],
  )
  const totalDuration = chosenServices.reduce((sum, s) => sum + s.durationMinutes, 0)
  const totalPrice = chosenServices.reduce((sum, s) => sum + s.price, 0)

  function handleClientSelect(c: SelectedClient | null) {
    setSelected(c)
    // T0.6 — picking a returning client pre-selects their last service for one-tap rebook.
    if (c?.lastServiceId && services.some((s) => s.id === c.lastServiceId)) setServiceId(c.lastServiceId)
  }

  const canSubmit = !!serviceId && !!computedStartsAt && !!selected && !walkIn.isPending

  function handleSubmit() {
    if (!canSubmit || !computedStartsAt || !serviceId || !selected) return
    // Defence-in-depth: a new client must carry a phone OR a name — never POST an identifier-less stub
    // (the picker gates this, but don't rely solely on its UI state).
    if (selected.kind === 'new' && !selected.phone && !selected.name?.trim()) return
    const base = { serviceId, startsAt: computedStartsAt, notifyClient, additionalServiceIds: additionalServiceIds.length ? additionalServiceIds : undefined }
    const payload = selected.kind === 'existing'
      ? { ...base, clientId: selected.clientId }
      : { ...base, clientName: selected.name?.trim() || undefined, clientPhone: selected.phone }
    walkIn.mutate(payload, { onSuccess: () => onOpenChange(false) })
  }

  return (
    <ResponsiveSheet open={open} onOpenChange={onOpenChange} title="Запись вживую" context="walk-in-booking">
      <div className="space-y-4 py-2">
        {/* When — editable time + date. The date toggles an INLINE calendar (no portal), so it works
            identically inside the desktop dialog and the mobile drawer (vaul + a portaled popover fight
            over focus/drag). */}
        <Field label="Когда">
          <div className="flex flex-wrap items-center gap-2">
            <TimeInput id="walkin-time" value={time} onChange={setTime} step={15} aria-label="Время записи" />
            <button
              type="button"
              aria-label="Дата записи"
              aria-expanded={datePickerOpen}
              onClick={() => setDatePickerOpen((v) => !v)}
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-border-rest bg-surface-base px-3 text-sm font-medium text-foreground transition-colors hover:bg-surface-tinted focus:outline-none focus:ring-2 focus:ring-primary/10"
            >
              <CalendarIcon size={15} className="text-text-muted" />
              <span className="capitalize">{format(date, 'd MMMM, EEEE', { locale: ru })}</span>
              <ChevronDown size={14} className={cn('text-text-muted transition-transform', datePickerOpen && 'rotate-180')} />
            </button>
          </div>
          {datePickerOpen && (
            <div className="mt-2 inline-block rounded-xl border border-border-rest bg-surface-base">
              <Calendar
                mode="single"
                selected={date}
                onSelect={(d) => { if (d) { setDate(d); setDatePickerOpen(false) } }}
                defaultMonth={date}
              />
            </div>
          )}
        </Field>

        {/* Service(s) — primary + optional additional (combo walk-in) */}
        <Field label="Услуги">
          {services.length === 0 ? (
            <p className="text-sm text-muted-foreground">Сначала добавьте услуги в профиль</p>
          ) : (
            <div className="space-y-1.5">
              <select
                value={serviceId ?? ''}
                onChange={(e) => {
                  const id = e.target.value || null
                  // Preserve the previous primary as an additional service so changing the primary
                  // never silently drops an already-selected service; de-dup the newly-picked id.
                  setAdditionalServiceIds((prev) => {
                    const without = prev.filter((x) => x !== id)
                    return serviceId && serviceId !== id ? [serviceId, ...without] : without
                  })
                  setServiceId(id)
                }}
                aria-label="Услуга"
                className="w-full rounded-lg border border-border-rest bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <option value="">Выберите услугу</option>
                {services.map((s) => (
                  <option key={s.id} value={s.id}>{s.title} — {s.durationMinutes} мин · {s.price} ₽</option>
                ))}
              </select>

              {additionalServiceIds.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {additionalServiceIds.map((id) => {
                    const s = services.find((x) => x.id === id)
                    if (!s) return null
                    return (
                      <span key={id} className="inline-flex items-center gap-1 rounded-full bg-surface-tinted px-2.5 py-1 text-xs font-medium">
                        {s.title}
                        <button
                          type="button"
                          aria-label={`Убрать услугу: ${s.title}`}
                          onClick={() => setAdditionalServiceIds((prev) => prev.filter((x) => x !== id))}
                          className="text-muted-foreground hover:text-foreground"
                        >
                          <X size={12} />
                        </button>
                      </span>
                    )
                  })}
                </div>
              )}

              {serviceId && availableToAdd.length > 0 && (
                <select
                  value=""
                  onChange={(e) => { if (e.target.value) setAdditionalServiceIds((prev) => [...prev, e.target.value]) }}
                  aria-label="Добавить услугу"
                  className="w-full rounded-lg border border-dashed border-border-rest bg-transparent px-3 py-2 text-sm text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                >
                  <option value="">+ Добавить услугу</option>
                  {availableToAdd.map((s) => (
                    <option key={s.id} value={s.id}>{s.title} — {s.durationMinutes} мин · {s.price} ₽</option>
                  ))}
                </select>
              )}

              {chosenServices.length > 1 && (
                <p className="text-xs text-text-muted">Итого: {totalDuration} мин · {totalPrice.toLocaleString('ru-RU')} ₽</p>
              )}
            </div>
          )}
        </Field>

        {/* Client — shared picker (existing search + new-by-phone + dup-detection) */}
        <Field label="Клиент">
          <ClientPicker
            key={startsAt?.getTime() ?? 'walkin-new'}
            selected={selected}
            onSelect={handleClientSelect}
            lastServiceTitleFor={(id) => services.find((s) => s.id === id)?.title}
            offline
          />
        </Field>

        {/* Notify — only meaningful for an existing (consented) client */}
        {selected?.kind === 'existing' && (
          <label htmlFor="walkin-notify" className="flex items-center gap-2 text-sm text-text-muted">
            <input
              id="walkin-notify"
              type="checkbox"
              aria-label="Уведомить клиента"
              checked={notifyClient}
              onChange={(e) => setNotifyClient(e.target.checked)}
            />
            Уведомить клиента
          </label>
        )}

        <button
          type="button"
          onClick={handleSubmit}
          disabled={!canSubmit}
          className={cn(
            'w-full rounded-xl py-3 text-sm font-semibold transition-colors',
            canSubmit ? 'bg-primary text-white hover:bg-primary/90' : 'bg-surface-tinted text-muted-foreground cursor-not-allowed',
          )}
        >
          {walkIn.isPending ? <Loader2 size={16} className="mx-auto animate-spin" /> : 'Создать запись'}
        </button>
      </div>
    </ResponsiveSheet>
  )
}

/**
 * A named GROUP, not a labelled field — every call site wraps several controls
 * (time + date, the service list + its add-picker, the notify checkbox), so a
 * `<label htmlFor>` would have to pick one of them and silently mislabel the
 * rest. `role="group"` + `aria-labelledby` names the whole set instead, which
 * is what the visible caption actually describes. Individual controls still
 * carry their own `aria-label`; this makes the caption reachable rather than
 * decorative.
 */
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  const labelId = useId()
  return (
    <div className="space-y-1.5" role="group" aria-labelledby={labelId}>
      <p id={labelId} className="text-xs font-medium text-text-muted">{label}</p>
      {children}
    </div>
  )
}
