'use client'

/* eslint-disable @next/next/no-img-element --
 * User-uploaded avatars/portfolio photos served from backend. Migrate to
 * next/image once the backend image hostname is added to next.config.ts
 * remotePatterns (currently only localhost is whitelisted).
 */

import { useState, useMemo, useEffect } from 'react'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import { useCreateBooking } from '@/hooks/useBookings'
import { useClients } from '@/hooks/useClientCrm'
import { useSalonMasters } from '@/hooks/useSalonMasters'
import { useInvalidateSalonCalendar } from '@/hooks/useSalonCalendarBookings'
import { format } from 'date-fns'
import { ru } from 'date-fns/locale'
import { Search, Loader2, User, Scissors } from 'lucide-react'
import { TimeInput } from '@/components/master/TimeInput'
import { cn } from '@/lib/utils'
import type { SalonMasterData } from '@/lib/api'

interface QuickAddBookingSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Pre-filled start time from calendar click */
  startsAt: Date | null
  /** Pre-filled salon master from clicked column (null = unassigned) */
  salonMasterId: string | null
  /** Salon owner's master profile ID (needed for bookingsApi.create masterId) */
  masterId: string
}

export function QuickAddBookingSheet({
  open,
  onOpenChange,
  startsAt,
  salonMasterId,
  masterId,
}: QuickAddBookingSheetProps) {
  const createBooking = useCreateBooking()
  const invalidate = useInvalidateSalonCalendar()
  const { data: masters = [] } = useSalonMasters()

  // Form state
  const [clientQuery, setClientQuery] = useState('')
  const [, setSelectedClientId] = useState<string | null>(null)
  const [selectedClientName, setSelectedClientName] = useState<string | null>(null)
  const [selectedServiceId, setSelectedServiceId] = useState<string | null>(null)
  const [selectedMasterId, setSelectedMasterId] = useState<string | null>(salonMasterId)
  const [time, setTime] = useState(startsAt ? format(startsAt, 'HH:mm') : '10:00')

  // Sync form state when props change (e.g., clicking a different empty slot).
  // The sheet stays mounted across slot selections, so props drive a full reset here.
  /* eslint-disable react-hooks/set-state-in-effect -- prop-driven sheet reset */
  useEffect(() => {
    setSelectedMasterId(salonMasterId)
    setTime(startsAt ? format(startsAt, 'HH:mm') : '10:00')
    setSelectedServiceId(null)
    setClientQuery('')
    setSelectedClientId(null)
    setSelectedClientName(null)
  }, [startsAt, salonMasterId])
  /* eslint-enable react-hooks/set-state-in-effect */

  // Client search
  const { data: clientsPage } = useClients(clientQuery.length >= 2 ? { q: clientQuery, size: 8 } : undefined)
  const clients = clientsPage?.content ?? []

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

  const canSubmit = selectedServiceId && computedStartsAt && !createBooking.isPending

  function handleSubmit() {
    if (!canSubmit || !computedStartsAt) return
    createBooking.mutate(
      {
        masterId,
        serviceId: selectedServiceId!,
        startsAt: computedStartsAt,
        ...(selectedMasterId ? { salonMasterId: selectedMasterId } : {}),
      },
      {
        onSuccess: () => {
          invalidate()
          onOpenChange(false)
          resetForm()
        },
      },
    )
  }

  function resetForm() {
    setClientQuery('')
    setSelectedClientId(null)
    setSelectedClientName(null)
    setSelectedServiceId(null)
    setSelectedMasterId(salonMasterId)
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
            <p className="text-[11px] text-muted-foreground">
              Длительность: {selectedService.durationMinutes} мин
            </p>
          )}
        </div>

        {/* Client search (optional) */}
        <div className="space-y-1.5">
          {/* eslint-disable-next-line jsx-a11y/label-has-for -- input is inside a JSX ternary; the htmlFor+id association is correct at runtime */}
          <label htmlFor="quick-booking-client" className="text-xs font-medium text-text-muted flex items-center gap-1 block">
            <User size={12} /> Клиент <span className="text-muted-foreground">(необязательно)</span>
            {selectedClientName ? (
              <div className="mt-1.5 flex items-center justify-between rounded-lg border border-border-rest px-3 py-2">
                <span className="text-sm">{selectedClientName}</span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedClientId(null)
                    setSelectedClientName(null)
                    setClientQuery('')
                  }}
                  className="text-xs text-muted-foreground hover:text-foreground"
                >
                  Убрать
                </button>
              </div>
            ) : (
              <div className="relative mt-1.5">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  id="quick-booking-client"
                  type="text"
                  aria-label="Поиск клиента по имени или телефону"
                  value={clientQuery}
                  onChange={(e) => setClientQuery(e.target.value)}
                  placeholder="Поиск по имени или телефону"
                  className="w-full rounded-lg border border-border-rest bg-transparent pl-8 pr-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
                />
              {clientQuery.length >= 2 && clients.length > 0 && (
                <div className="absolute z-30 mt-1 w-full rounded-lg border border-border-rest bg-surface-base shadow-elevated max-h-48 overflow-y-auto">
                  {clients.map((c) => (
                    <button
                      key={c.clientId}
                      type="button"
                      onClick={() => {
                        setSelectedClientId(c.clientId)
                        setSelectedClientName(c.name ?? 'Клиент')
                        setClientQuery('')
                      }}
                      className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-surface-tinted text-left"
                    >
                      {c.avatarUrl ? (
                        <img src={c.avatarUrl} alt="" className="h-6 w-6 rounded-full object-cover" />
                      ) : (
                        <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-[10px] font-bold text-primary">
                          {(c.name ?? '?').charAt(0)}
                        </div>
                      )}
                      <span>{c.name ?? 'Клиент'}</span>
                      {c.totalVisits > 0 && (
                        <span className="text-[10px] text-muted-foreground ml-auto">{c.totalVisits} визитов</span>
                      )}
                    </button>
                  ))}
                </div>
              )}
              {clientQuery.length >= 2 && clients.length === 0 && (
                <div className="absolute z-30 mt-1 w-full rounded-lg border border-border-rest bg-surface-base shadow-elevated px-3 py-2">
                  <p className="text-sm text-muted-foreground">Не найдено</p>
                </div>
              )}
            </div>
          )}
          </label>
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
          {createBooking.isPending ? (
            <Loader2 size={16} className="mx-auto animate-spin" />
          ) : (
            'Создать запись'
          )}
        </button>
      </div>
    </ResponsiveSheet>
  )
}
