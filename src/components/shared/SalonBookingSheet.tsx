'use client'

/* eslint-disable @next/next/no-img-element --
 * User-uploaded avatars/portfolio photos served from backend. Migrate to
 * next/image once the backend image hostname is added to next.config.ts
 * remotePatterns (currently only localhost is whitelisted).
 */

import { useState, useMemo, useEffect, useRef } from 'react'
import { ResponsiveSheet } from './ResponsiveSheet'
import { useSalonCatalog, useSalonServiceMasters, useSalonAnySlots } from '@/hooks/useSalonBooking'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { salonsApi } from '@/lib/api'
import { cn } from '@/lib/utils'
import { Clock, User, ChevronLeft, Check, Palmtree, CalendarDays } from 'lucide-react'
import { toast } from 'sonner'
import type { SalonServiceOffering, SalonAnySlot } from '@/types/api'

type Step = 'service' | 'master' | 'time' | 'confirm' | 'done'

interface SalonBookingSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  salonId: string
  salonName: string
  initialServiceId?: string | null
  initialMasterId?: string | null
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'short' })
}

function todayStr(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function SalonBookingSheet({ open, onOpenChange, salonId, salonName, initialServiceId }: SalonBookingSheetProps) {
  const [step, setStep] = useState<Step>(initialServiceId ? 'master' : 'service')
  const [serviceId, setServiceId] = useState<string | null>(initialServiceId ?? null)
  const [selectedMaster, setSelectedMaster] = useState<SalonServiceOffering | null>(null)
  const [isAnyMaster, setIsAnyMaster] = useState(true)
  const [date, setDate] = useState(todayStr())
  const [selectedSlot, setSelectedSlot] = useState<SalonAnySlot | null>(null)
  const [sortMode, setSortMode] = useState<'earliest' | 'cheapest' | 'recommended'>('earliest')

  // Reset state when the sheet transitions from closed → open, re-seeding from props.
  // Tracking the previous-open state via ref avoids resetting on every re-render while
  // the sheet stays open.
  const prevOpenRef = useRef(false)
  /* eslint-disable react-hooks/set-state-in-effect -- sheet open-edge reset from props */
  useEffect(() => {
    if (open && !prevOpenRef.current) {
      setStep(initialServiceId ? 'master' : 'service')
      setServiceId(initialServiceId ?? null)
      setSelectedMaster(null)
      setIsAnyMaster(true)
      setDate(todayStr())
      setSelectedSlot(null)
      setSortMode('earliest')
    }
    prevOpenRef.current = open
  }, [open, initialServiceId])
  /* eslint-enable react-hooks/set-state-in-effect */

  const { data: catalog } = useSalonCatalog(salonId)
  const { data: masters } = useSalonServiceMasters(salonId, serviceId)
  const { data: anySlots, isLoading: slotsLoading } = useSalonAnySlots(salonId, date, serviceId, sortMode === 'recommended' ? 'RECOMMENDED' : undefined)

  const selectedService = useMemo(() => catalog?.find(s => s.id === serviceId), [catalog, serviceId])

  // Filter slots by master if specific master selected
  const displaySlots = useMemo(() => {
    if (!anySlots) return []
    let slots = isAnyMaster ? anySlots : anySlots.filter(s => s.salonMasterId === selectedMaster?.salonMasterId)
    if (sortMode === 'cheapest') {
      slots = [...slots].sort((a, b) => a.priceKopecks - b.priceKopecks || new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime())
    }
    return slots
  }, [anySlots, isAnyMaster, selectedMaster, sortMode])

  const qc = useQueryClient()
  const createBooking = useMutation({
    mutationFn: async () => {
      if (!selectedSlot || !serviceId) throw new Error('Missing data')
      const offering = masters?.find(m => m.salonMasterId === selectedSlot.salonMasterId)
      if (!offering) throw new Error('Master offering not found')
      const res = await salonsApi.createSalonBooking({
        salonId,
        salonMasterId: selectedSlot.salonMasterId,
        salonServiceId: offering.serviceId,
        startsAt: selectedSlot.startsAt,
      })
      return res.data.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bookings'] })
      setStep('done')
      toast.success('Запись создана!')
    },
    onError: (err: unknown) => {
      const message = (err as { response?: { data?: { error?: string } } })?.response?.data?.error
      toast.error(message ?? 'Не удалось создать запись')
    },
  })

  const title = step === 'service' ? 'Выберите услугу'
    : step === 'master' ? 'Выберите мастера'
    : step === 'time' ? 'Выберите время'
    : step === 'confirm' ? 'Подтверждение'
    : 'Готово!'

  const handleBack = () => {
    if (step === 'master') setStep('service')
    else if (step === 'time') setStep('master')
    else if (step === 'confirm') setStep('time')
  }

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      context="salon-booking"
      headerLeft={step !== 'service' && step !== 'done' ? (
        <button onClick={handleBack} className="flex h-8 w-8 items-center justify-center rounded-lg text-foreground/50 hover:bg-surface-tinted">
          <ChevronLeft size={18} />
        </button>
      ) : undefined}
    >
      <div className="px-1 pb-4">
        {/* ═══ STEP 1: SERVICE ═══ */}
        {step === 'service' && (
          <div className="space-y-2" data-testid="step-service">
            {catalog?.map(service => (
              <button
                key={service.key}
                onClick={() => { setServiceId(service.id); setStep('master') }}
                className="flex w-full items-center justify-between rounded-xl border border-border-rest bg-white p-3 text-left transition-all hover:bg-surface-tinted/30"
              >
                <div>
                  <p className="text-[14px] font-medium text-foreground">{service.name}</p>
                  <div className="flex items-center gap-2 mt-0.5 text-[11px] text-foreground/50">
                    <span>{service.minPriceKopecks === service.maxPriceKopecks ? `${(service.minPriceKopecks / 100).toLocaleString('ru-RU')} ₽` : `от ${(service.minPriceKopecks / 100).toLocaleString('ru-RU')} ₽`}</span>
                    <span className="flex items-center gap-0.5"><Clock size={9} /> {service.minDurationMinutes} мин</span>
                  </div>
                </div>
                <ChevronLeft size={14} className="rotate-180 text-foreground/30" />
              </button>
            ))}
          </div>
        )}

        {/* ═══ STEP 2: MASTER ═══ */}
        {step === 'master' && (
          <div className="space-y-2" data-testid="step-master">
            {/* Any master option */}
            <button
              onClick={() => { setIsAnyMaster(true); setSelectedMaster(null); setStep('time') }}
              className={cn(
                'flex w-full items-center gap-3 rounded-xl border-2 p-3 text-left transition-all',
                'border-primary bg-primary/5',
              )}
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                <User size={18} className="text-primary" />
              </div>
              <div>
                <p className="text-[14px] font-semibold text-foreground">Любой мастер</p>
                <p className="text-[11px] text-primary font-medium">Ближайшее время</p>
              </div>
            </button>

            {/* Master list */}
            {masters?.map(m => (
              <button
                key={m.salonMasterId}
                disabled={m.onVacation}
                onClick={() => { setIsAnyMaster(false); setSelectedMaster(m); setStep('time') }}
                className={cn(
                  'flex w-full items-center gap-3 rounded-xl border border-border-rest bg-white p-3 text-left transition-all hover:bg-surface-tinted/30',
                  m.onVacation && 'opacity-50 cursor-not-allowed',
                )}
              >
                {m.salonMasterAvatarUrl ? (
                  <img src={m.salonMasterAvatarUrl} alt="" className="h-10 w-10 rounded-full object-cover" />
                ) : (
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-tinted text-[12px] font-semibold text-foreground/50">
                    {m.salonMasterName.charAt(0)}
                  </div>
                )}
                <div className="flex-1">
                  <p className="text-[14px] font-medium text-foreground">{m.salonMasterName}</p>
                  <div className="flex items-center gap-2 text-[11px] text-foreground/50">
                    <span>{(m.priceKopecks / 100).toLocaleString('ru-RU')} ₽</span>
                    <span>{m.durationMinutes} мин</span>
                  </div>
                </div>
                {m.onVacation && (
                  <span className="flex items-center gap-0.5 text-[10px] text-accent">
                    <Palmtree size={10} /> Отпуск
                  </span>
                )}
              </button>
            ))}
          </div>
        )}

        {/* ═══ STEP 3: TIME ═══ */}
        {step === 'time' && (
          <div className="space-y-4" data-testid="step-time">
            {/* Date picker */}
            <div>
              <input
                aria-label="Дата записи"
                type="date"
                value={date}
                min={todayStr()}
                onChange={e => { setDate(e.target.value); setSelectedSlot(null) }}
                className="w-full rounded-xl border border-border-rest bg-white px-4 py-2.5 text-[14px] text-foreground"
              />
            </div>

            {/* Sort tabs (for any master) */}
            {isAnyMaster && (
              <div className="flex gap-1">
                <button
                  onClick={() => setSortMode('earliest')}
                  className={cn('rounded-full px-3 py-1 text-[12px] font-medium transition-colors', sortMode === 'earliest' ? 'bg-foreground text-white' : 'text-foreground/50 hover:bg-surface-tinted')}
                >
                  Ближайшее
                </button>
                <button
                  onClick={() => setSortMode('cheapest')}
                  className={cn('rounded-full px-3 py-1 text-[12px] font-medium transition-colors', sortMode === 'cheapest' ? 'bg-foreground text-white' : 'text-foreground/50 hover:bg-surface-tinted')}
                >
                  Дешевле
                </button>
                <button
                  onClick={() => setSortMode('recommended')}
                  className={cn('rounded-full px-3 py-1 text-[12px] font-medium transition-colors', sortMode === 'recommended' ? 'bg-primary text-white' : 'text-foreground/50 hover:bg-surface-tinted')}
                >
                  Рекомендуем
                </button>
              </div>
            )}

            {/* Slots */}
            {slotsLoading && (
              <div className="space-y-2">
                {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-12 rounded-xl motion-shimmer" />)}
              </div>
            )}

            {!slotsLoading && displaySlots.length === 0 && (
              <div className="flex flex-col items-center py-8 text-center">
                <CalendarDays size={28} className="text-foreground/20 mb-2" />
                <p className="text-[14px] text-foreground/50">Нет свободных слотов на эту дату</p>
                <p className="text-[12px] text-foreground/40 mt-1">Попробуйте другую дату или выберите «Любой мастер»</p>
              </div>
            )}

            {displaySlots.length > 0 && (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {displaySlots.map((slot) => (
                  <button
                    key={`${slot.salonMasterId}-${slot.startsAt}`}
                    onClick={() => { setSelectedSlot(slot); setStep('confirm') }}
                    className={cn(
                      'rounded-xl border bg-white p-2.5 text-left transition-all hover:border-primary',
                      selectedSlot?.startsAt === slot.startsAt && selectedSlot?.salonMasterId === slot.salonMasterId
                        ? 'border-primary bg-primary/5'
                        : 'border-border-rest',
                    )}
                  >
                    <p className="text-[14px] font-semibold text-foreground">{formatTime(slot.startsAt)}</p>
                    <div className="flex items-center gap-1 mt-0.5 text-[10px] text-foreground/50">
                      {isAnyMaster && <span className="min-w-0 truncate">{slot.salonMasterName}</span>}
                      {slot.reason && (
                        <span className="text-[11px] font-medium text-primary">{slot.reason}</span>
                      )}
                      <span className="shrink-0">{(slot.priceKopecks / 100).toLocaleString('ru-RU')} ₽</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ═══ CONFIRM ═══ */}
        {step === 'confirm' && selectedSlot && (
          <div className="space-y-4" data-testid="step-confirm">
            <div className="rounded-2xl border border-border-rest bg-white p-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-[12px] text-foreground/50">Салон</p>
                <p className="text-[13px] font-medium text-foreground">{salonName}</p>
              </div>
              <div className="flex items-center justify-between">
                <p className="text-[12px] text-foreground/50">Услуга</p>
                <p className="text-[13px] font-medium text-foreground">{selectedService?.name}</p>
              </div>
              <div className="flex items-center justify-between">
                <p className="text-[12px] text-foreground/50">Мастер</p>
                <p className="text-[13px] font-medium text-foreground">{selectedSlot.salonMasterName}</p>
              </div>
              <div className="flex items-center justify-between">
                <p className="text-[12px] text-foreground/50">Дата и время</p>
                <p className="text-[13px] font-medium text-foreground">{formatDate(selectedSlot.startsAt)}, {formatTime(selectedSlot.startsAt)}</p>
              </div>
              <div className="flex items-center justify-between">
                <p className="text-[12px] text-foreground/50">Длительность</p>
                <p className="text-[13px] font-medium text-foreground">{selectedSlot.durationMinutes} мин</p>
              </div>
              <div className="border-t border-border-rest pt-3 flex items-center justify-between">
                <p className="text-[14px] font-semibold text-foreground">Стоимость</p>
                <p className="text-[18px] font-bold text-foreground">{(selectedSlot.priceKopecks / 100).toLocaleString('ru-RU')} ₽</p>
              </div>
            </div>

            <button
              onClick={() => createBooking.mutate()}
              disabled={createBooking.isPending}
              className="w-full rounded-full bg-primary py-3 text-[15px] font-bold text-white transition-all hover:bg-primary/90 disabled:opacity-50"
            >
              {createBooking.isPending ? 'Создание...' : 'Подтвердить запись'}
            </button>
          </div>
        )}

        {/* ═══ DONE ═══ */}
        {step === 'done' && (
          <div className="flex flex-col items-center py-8 text-center" data-testid="step-done">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-state-success/10 mb-4">
              <Check size={28} className="text-state-success" />
            </div>
            <p className="text-[18px] font-semibold text-foreground">Запись создана!</p>
            <p className="mt-1.5 text-[13px] text-foreground/50">
              {selectedSlot && `${selectedService?.name} · ${selectedSlot.salonMasterName} · ${formatDate(selectedSlot.startsAt)}, ${formatTime(selectedSlot.startsAt)}`}
            </p>
            <button
              onClick={() => onOpenChange(false)}
              className="mt-6 rounded-full bg-foreground px-8 py-2.5 text-[13px] font-bold text-white"
            >
              Готово
            </button>
          </div>
        )}
      </div>
    </ResponsiveSheet>
  )
}
