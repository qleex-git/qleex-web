'use client'

// F101: migrated to `next/image` (prod hosts in next.config.ts remotePatterns).

import { useState, useMemo, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { isReferralEnabled } from '@/lib/features'
import Image from 'next/image'
import { ResponsiveSheet } from './ResponsiveSheet'
import { StepProgressBar, BookingStepDone, BookingStepDate } from '@/components/shared/booking-steps'
import { PdTransferNotice } from '@/components/shared/booking-steps/PdTransferNotice'
import { useSalonCatalog, useSalonServiceMasters, useSalonAnySlots } from '@/hooks/useSalonBooking'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { salonsApi } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'
import { useAuthSheetStore } from '@/stores/auth-sheet'
import { cn } from '@/lib/utils'
import { Clock, User, ChevronLeft, Palmtree, CalendarDays } from 'lucide-react'
import { toast } from 'sonner'
import { EmptyState } from '@/components/shared/EmptyState'
import { Card } from '@/components/ui/card'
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

export function SalonBookingSheet({ open, onOpenChange, salonId, salonName, initialServiceId, initialMasterId }: SalonBookingSheetProps) {
  const [step, setStep] = useState<Step>(initialServiceId ? 'master' : 'service')
  const [serviceId, setServiceId] = useState<string | null>(initialServiceId ?? null)
  const [selectedMaster, setSelectedMaster] = useState<SalonServiceOffering | null>(null)
  const [isAnyMaster, setIsAnyMaster] = useState(true)
  const [date, setDate] = useState(todayStr())
  const [selectedSlot, setSelectedSlot] = useState<SalonAnySlot | null>(null)
  const [sortMode, setSortMode] = useState<'earliest' | 'cheapest' | 'recommended'>('earliest')

  const router = useRouter()
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const openAuth = useAuthSheetStore((s) => s.openAuth)
  const authSheetOpen = useAuthSheetStore((s) => s.open)
  // Late-auth: while the global auth sheet is up on top of us, keep THIS sheet
  // open (block outside-close) so the anonymous visitor's selection survives to
  // the post-login resume. Cleared on success (onComplete) or cancel (effect below).
  const authInFlightRef = useRef(false)
  // Bumped each time an auth attempt is dismissed, so a late-resolving request's
  // stale onComplete (the auth flow has no AbortController) can't resurrect an
  // abandoned booking.
  const authGenRef = useRef(0)
  // Synchronous re-entrancy guard for the commit mutation (isPending updates a
  // tick late, so a fast double-tap could otherwise fire two bookings).
  const submittingRef = useRef(false)
  // Scroll target: after a date is picked in the calendar, bring the slots into view.
  const slotsAnchorRef = useRef<HTMLDivElement>(null)
  // One-shot: preselect initialMasterId (a specific salon master tapped from the
  // team cards) once its offering for the chosen service loads — guarded so it
  // can't override a manual «any master» / different-master choice.
  const masterPrefilledRef = useRef(false)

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
      masterPrefilledRef.current = false
    }
    prevOpenRef.current = open
  }, [open, initialServiceId])
  /* eslint-enable react-hooks/set-state-in-effect */

  // Auth sheet dismissed while we were waiting — cancelled outright, OR abandoned
  // at a later step (e.g. the mandatory «name» screen) AFTER tokens already
  // authenticated the session. Either way: drop the close-guard so this sheet is
  // dismissable again, and bump the generation so a late-resolving auth request's
  // stale onComplete can't resurrect an abandoned booking. On SUCCESS this never
  // runs with the ref still set — AuthSheet fires onComplete synchronously
  // (clearing the ref + submitting) BEFORE this effect, so the generation stays
  // matched and the booking goes through.
  useEffect(() => {
    if (!authSheetOpen && authInFlightRef.current) {
      authInFlightRef.current = false
      authGenRef.current += 1
    }
  }, [authSheetOpen])

  const { data: catalog, isLoading: catalogLoading, isError: catalogError } = useSalonCatalog(salonId)
  const { data: masters, isLoading: mastersLoading, isError: mastersError } = useSalonServiceMasters(salonId, serviceId)
  const { data: anySlots, isLoading: slotsLoading } = useSalonAnySlots(salonId, date, serviceId, sortMode === 'recommended' ? 'RECOMMENDED' : undefined)

  // Preselect a specific master handed in via initialMasterId (e.g. tapped on a
  // salon team card) once its offering for the chosen service loads. One-shot,
  // and only while still on the master step so a manual choice isn't overridden.
  /* eslint-disable react-hooks/set-state-in-effect -- one-shot master preselect from loaded data */
  useEffect(() => {
    if (!open || masterPrefilledRef.current || step !== 'master') return
    if (!initialMasterId || !serviceId || !masters?.length) return
    const offering = masters.find((m) => m.salonMasterId === initialMasterId)
    // Skip preselect for a missing OR on-vacation master — mirror the manual master
    // list (which disables on-vacation entries + shows «Отпуск»): otherwise tapping an
    // on-vacation team card would jump straight to an empty slot grid with no
    // explanation. Leaving the ref unset lets a later service change (where the master
    // is bookable) still preselect them.
    if (!offering || offering.onVacation) return
    masterPrefilledRef.current = true
    setIsAnyMaster(false)
    setSelectedMaster(offering)
    setStep('time')
  }, [open, initialMasterId, serviceId, masters, step])
  /* eslint-enable react-hooks/set-state-in-effect */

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

  // Fire the booking mutation exactly once (synchronous guard + isPending).
  function submitBooking() {
    if (submittingRef.current || createBooking.isPending) return
    if (!selectedSlot || !serviceId) return
    submittingRef.current = true
    createBooking.mutate(undefined, { onSettled: () => { submittingRef.current = false } })
  }

  // Commit-step handler. The late-auth gate lives HERE (the commit point): an
  // anonymous visitor configures the whole booking and only signs in to confirm.
  // We never reset the selection — the sheet stays open under the auth sheet and
  // onComplete resumes the booking with the picked slot intact.
  function commit() {
    if (!selectedSlot || !serviceId) return
    if (!isAuthenticated) {
      authInFlightRef.current = true
      const gen = authGenRef.current
      openAuth({
        registrationContext: 'CLIENT',
        onComplete: () => {
          // Ignore a resurrected onComplete from an auth attempt the visitor
          // dismissed — its generation was bumped when the sheet closed.
          if (authGenRef.current !== gen) return
          authInFlightRef.current = false
          submitBooking()
        },
      })
      return
    }
    submitBooking()
  }

  // Block the auth overlay's outside-interaction from dismissing this sheet
  // mid-login (that would discard the anonymous selection — the C1 dead-end).
  const handleSheetOpenChange = (v: boolean) => {
    if (!v && authInFlightRef.current) return
    onOpenChange(v)
  }

  // Steps this booking actually traverses — drives the progress-bar denominator.
  // 'service' is skipped when the sheet opened with a preselected service.
  const stepOrder: Step[] = [
    ...(initialServiceId ? [] : ['service' as Step]),
    'master',
    'time',
    'confirm',
    'done',
  ]

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={handleSheetOpenChange}
      title={title}
      context="salon-booking"
      headerLeft={step !== 'service' && step !== 'done' ? (
        <button onClick={handleBack} className="flex h-8 w-8 items-center justify-center rounded-lg text-foreground/50 hover:bg-surface-tinted">
          <ChevronLeft size={18} />
        </button>
      ) : undefined}
    >
      <div className="px-1 pb-4">
        {step !== 'done' && <StepProgressBar steps={stepOrder} currentStep={step} />}

        {/* ═══ STEP 1: SERVICE ═══ */}
        {step === 'service' && (
          <div className="space-y-2" data-testid="step-service">
            {catalogLoading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <div key={i} data-testid="step-service-skeleton" className="h-[62px] rounded-xl motion-shimmer" />
              ))
            ) : catalogError ? (
              <p className="py-8 text-center text-sm text-foreground/50">Не удалось загрузить услуги. Попробуйте позже.</p>
            ) : !catalog || catalog.length === 0 ? (
              <p className="py-8 text-center text-sm text-foreground/50">У салона пока нет услуг для записи</p>
            ) : (
              catalog.map(service => (
                <button
                  key={service.key}
                  onClick={() => { setServiceId(service.id); setStep('master') }}
                  className="flex w-full items-center justify-between rounded-xl border border-border-rest bg-card p-3 text-left transition-all hover:bg-surface-tinted/30"
                >
                  <div>
                    <p className="text-sm font-medium text-foreground">{service.name}</p>
                    <div className="flex items-center gap-2 mt-0.5 text-xs text-foreground/50">
                      <span>{service.minPriceKopecks === service.maxPriceKopecks ? `${(service.minPriceKopecks / 100).toLocaleString('ru-RU')} ₽` : `от ${(service.minPriceKopecks / 100).toLocaleString('ru-RU')} ₽`}</span>
                      <span className="flex items-center gap-0.5"><Clock size={9} /> {service.minDurationMinutes} мин</span>
                    </div>
                  </div>
                  <ChevronLeft size={14} className="rotate-180 text-foreground/30" />
                </button>
              ))
            )}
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
                <p className="text-sm font-semibold text-foreground">Любой мастер</p>
                <p className="text-xs text-primary font-medium">Ближайшее время</p>
              </div>
            </button>

            {/* Master list — «Любой мастер» above always works, so loading/error here degrade
                gracefully rather than blanking the step. */}
            {mastersLoading ? (
              Array.from({ length: 3 }).map((_, i) => (
                <div key={i} data-testid="step-master-skeleton" className="h-[68px] rounded-xl motion-shimmer" />
              ))
            ) : mastersError ? (
              <p className="py-4 text-center text-sm text-foreground/50">
                Не удалось загрузить мастеров — «Любой мастер» подберёт ближайшее время.
              </p>
            ) : (
              masters?.map(m => (
                <button
                  key={m.salonMasterId}
                  disabled={m.onVacation}
                  onClick={() => { setIsAnyMaster(false); setSelectedMaster(m); setStep('time') }}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-xl border border-border-rest bg-card p-3 text-left transition-all hover:bg-surface-tinted/30',
                    m.onVacation && 'opacity-50 cursor-not-allowed',
                  )}
                >
                  {m.salonMasterAvatarUrl ? (
                    <Image src={m.salonMasterAvatarUrl} alt="" width={40} height={40} className="h-10 w-10 rounded-full object-cover" />
                  ) : (
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-tinted text-xs font-semibold text-foreground/50">
                      {m.salonMasterName.charAt(0)}
                    </div>
                  )}
                  <div className="flex-1">
                    <p className="text-sm font-medium text-foreground">{m.salonMasterName}</p>
                    <div className="flex items-center gap-2 text-xs text-foreground/50">
                      <span>{(m.priceKopecks / 100).toLocaleString('ru-RU')} ₽</span>
                      <span>{m.durationMinutes} мин</span>
                    </div>
                  </div>
                  {m.onVacation && (
                    <span className="flex items-center gap-0.5 text-2xs text-accent">
                      <Palmtree size={10} /> Отпуск
                    </span>
                  )}
                </button>
              ))
            )}
          </div>
        )}

        {/* ═══ STEP 3: TIME ═══ */}
        {step === 'time' && (
          <div className="space-y-4" data-testid="step-time">
            {/* Date — reuses the master month-calendar (BookingStepDate) in place of a
                bare <input type=date>. No masterId is passed, so the per-master
                availability shading + next-slot pin stay inert (their hooks are
                guarded on !!masterId); onNext scrolls the slot list into view. */}
            <BookingStepDate
              date={date}
              minDate={todayStr()}
              formatTime={formatTime}
              onDateChange={(d) => { setDate(d); setSelectedSlot(null) }}
              onNext={() => slotsAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })}
            />

            <div ref={slotsAnchorRef} className="scroll-mt-2" />

            {/* Sort tabs (for any master) */}
            {isAnyMaster && (
              <div className="flex gap-1">
                <button
                  onClick={() => setSortMode('earliest')}
                  className={cn('rounded-full px-3 py-1 text-xs font-medium transition-colors', sortMode === 'earliest' ? 'bg-foreground text-background' : 'text-foreground/50 hover:bg-surface-tinted')}
                >
                  Ближайшее
                </button>
                <button
                  onClick={() => setSortMode('cheapest')}
                  className={cn('rounded-full px-3 py-1 text-xs font-medium transition-colors', sortMode === 'cheapest' ? 'bg-foreground text-background' : 'text-foreground/50 hover:bg-surface-tinted')}
                >
                  Дешевле
                </button>
                <button
                  onClick={() => setSortMode('recommended')}
                  className={cn('rounded-full px-3 py-1 text-xs font-medium transition-colors', sortMode === 'recommended' ? 'bg-primary text-primary-foreground' : 'text-foreground/50 hover:bg-surface-tinted')}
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
              <EmptyState
                size="inline"
                className="py-8"
                icon={<CalendarDays size={28} className="text-foreground/20" />}
                title="Нет свободных слотов на эту дату"
                titleClassName="text-sm text-foreground/50"
                description="Попробуйте другую дату или выберите «Любой мастер»"
                descriptionClassName="text-xs text-foreground/40 mt-1"
              />
            )}

            {displaySlots.length > 0 && (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {displaySlots.map((slot) => (
                  <button
                    key={`${slot.salonMasterId}-${slot.startsAt}`}
                    onClick={() => { setSelectedSlot(slot); setStep('confirm') }}
                    className={cn(
                      'rounded-xl border bg-card p-2.5 text-left transition-all hover:border-primary',
                      selectedSlot?.startsAt === slot.startsAt && selectedSlot?.salonMasterId === slot.salonMasterId
                        ? 'border-primary bg-primary/5'
                        : 'border-border-rest',
                    )}
                  >
                    <p className="text-sm font-semibold text-foreground">{formatTime(slot.startsAt)}</p>
                    <div className="flex items-center gap-1 mt-0.5 text-2xs text-foreground/50">
                      {isAnyMaster && <span className="min-w-0 truncate">{slot.salonMasterName}</span>}
                      {slot.reason && (
                        <span className="text-xs font-medium text-primary">{slot.reason}</span>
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
            <Card variant="flat" padding="sm" className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs text-foreground/50">Салон</p>
                <p className="text-sm font-medium text-foreground">{salonName}</p>
              </div>
              <div className="flex items-center justify-between">
                <p className="text-xs text-foreground/50">Услуга</p>
                <p className="text-sm font-medium text-foreground">{selectedService?.name}</p>
              </div>
              <div className="flex items-center justify-between">
                <p className="text-xs text-foreground/50">Мастер</p>
                <p className="text-sm font-medium text-foreground">{selectedSlot.salonMasterName}</p>
              </div>
              <div className="flex items-center justify-between">
                <p className="text-xs text-foreground/50">Дата и время</p>
                <p className="text-sm font-medium text-foreground">{formatDate(selectedSlot.startsAt)}, {formatTime(selectedSlot.startsAt)}</p>
              </div>
              <div className="flex items-center justify-between">
                <p className="text-xs text-foreground/50">Длительность</p>
                <p className="text-sm font-medium text-foreground">{selectedSlot.durationMinutes} мин</p>
              </div>
              <div className="border-t border-border-rest pt-3 flex items-center justify-between">
                <p className="text-sm font-semibold text-foreground">Стоимость</p>
                <p className="text-xl font-bold text-foreground">{(selectedSlot.priceKopecks / 100).toLocaleString('ru-RU')} ₽</p>
              </div>
            </Card>

            {/* 152-ФЗ ст.6 ч.1 п.5 — PD-transfer notice (shared with the master confirm step). */}
            <PdTransferNotice testId="salon-transfer-notice" />

            <button
              onClick={commit}
              disabled={createBooking.isPending}
              className="w-full rounded-full bg-primary py-3 text-base font-bold text-primary-foreground transition-all hover:bg-primary/90 disabled:opacity-50"
            >
              {createBooking.isPending ? 'Создание...' : 'Подтвердить запись'}
            </button>
          </div>
        )}

        {/* ═══ DONE — reuses the master success screen (summary + «в календарь» .ics).
            No favourite prompt: a salonMasterId is not a favouritable platform master. ═══ */}
        {step === 'done' && selectedSlot && (() => {
          const start = new Date(selectedSlot.startsAt)
          const end = new Date(start.getTime() + selectedSlot.durationMinutes * 60_000)
          return (
            <BookingStepDone
              masterId={selectedSlot.salonMasterId}
              showFavoritePrompt={false}
              appointment={{
                serviceTitle: selectedService?.name ?? 'Услуга',
                masterName: selectedSlot.salonMasterName,
                slotDate: start.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', weekday: 'long' }),
                slotTime: `${formatTime(selectedSlot.startsAt)} – ${formatTime(end.toISOString())}`,
                startsAt: selectedSlot.startsAt,
                endsAt: end.toISOString(),
              }}
              onClose={() => onOpenChange(false)}
              onGoToBookings={() => { onOpenChange(false); router.push('/bookings') }}
              // Opt-in, exactly like the master flow: wired only when the referral surface
              // exists, so the button is never dead.
              onInviteFriend={isReferralEnabled() ? () => { onOpenChange(false); router.push('/profile/referrals') } : undefined}
            />
          )
        })()}
      </div>
    </ResponsiveSheet>
  )
}
