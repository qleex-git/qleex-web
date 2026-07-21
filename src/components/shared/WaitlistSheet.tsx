'use client'

import { useEffect, useState } from 'react'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { TimeInput } from '@/components/master/TimeInput'
import { useAddToWaitlist, useClaimWaitlist, useRemoveFromWaitlist, useWaitlist } from '@/hooks/useWaitlist'
import { track } from '@/lib/analytics'
import { cityWaitlistApi } from '@/lib/api'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'

/** Master-slot queue: join the waitlist for a specific master + service + date. */
interface MasterSlotWaitlistProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode?: 'master'
  masterId: string
  masterDisplayName: string
  serviceId: string
  serviceName: string
  desiredDate: string
  /**
   * Let the visitor change the day inside the sheet, seeded from `desiredDate`.
   *
   * Opt-in and OFF by default so the BookingSheet contract is untouched: there the day is
   * already chosen on the date step, so it stays a read-only echo. The master-PROFILE entry
   * point has no date step at all — without this the visitor could only ever queue for the
   * seeded day, which makes the surface close to useless.
   */
  dateEditable?: boolean
}

/** City-supply demand capture: «сообщить, когда в городе появятся мастера». */
interface CitySupplyWaitlistProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: 'city-supply'
  cityName: string
  query?: string
}

type WaitlistSheetProps = MasterSlotWaitlistProps | CitySupplyWaitlistProps

/**
 * Client waitlist sheet — two shapes discriminated by `mode`:
 *  - default / `mode="master"` — the original per-slot queue (BookingSheet uses this).
 *  - `mode="city-supply"`      — empty-catalog demand-capture CTA when a city has no
 *                                masters yet. Persists the demand server-side via
 *                                `cityWaitlistApi.subscribe` (public, anonymous-friendly)
 *                                and records analytics; a soft toast confirms.
 *
 * The dispatcher deliberately calls no hooks so each arm can call its own
 * hooks unconditionally (rules-of-hooks).
 */
export function WaitlistSheet(props: WaitlistSheetProps) {
  return props.mode === 'city-supply'
    ? <CitySupplyWaitlistSheet {...props} />
    : <MasterSlotWaitlistSheet {...props} />
}

function CitySupplyWaitlistSheet({ open, onOpenChange, cityName, query }: CitySupplyWaitlistProps) {
  const [submitting, setSubmitting] = useState(false)

  // This sheet is kept always-mounted by MastersCatalogPage, so `submitting` would
  // otherwise persist across cities: after the first successful submit (which closes
  // the sheet) the button would stay disabled + spinning forever. Reset on close so
  // every reopen — a different city — starts fresh.
  /* eslint-disable react-hooks/set-state-in-effect -- reset the in-flight guard when the always-mounted sheet closes */
  useEffect(() => {
    if (!open) setSubmitting(false)
  }, [open])
  /* eslint-enable react-hooks/set-state-in-effect */

  const handleNotify = async () => {
    if (submitting) return
    setSubmitting(true)
    track('catalog_supply_waitlist_requested', { city: cityName, ...(query ? { query } : {}) })
    try {
      await cityWaitlistApi.subscribe({ cityName, ...(query ? { query } : {}) })
      toast.success(`Спасибо! Мы сообщим, когда в городе ${cityName} появятся мастера.`)
      onOpenChange(false)
    } catch {
      toast.error('Не удалось сохранить заявку. Попробуйте ещё раз.')
      setSubmitting(false)
    }
  }

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Сообщить о появлении мастеров"
      context="catalog_supply_waitlist"
    >
      <div className="space-y-4 px-1">
        <p className="text-sm text-text-muted">
          В городе {cityName} пока нет мастеров{query ? ` по запросу «${query}»` : ''}. Оставьте
          заявку — как только они появятся, мы откроем запись.
        </p>
        <Button className="w-full" onClick={handleNotify} disabled={submitting} data-testid="supply-waitlist-notify">
          {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Сообщить, когда появятся мастера
        </Button>
      </div>
    </ResponsiveSheet>
  )
}

function MasterSlotWaitlistSheet({
  open,
  onOpenChange,
  masterId,
  masterDisplayName,
  serviceId,
  serviceName,
  desiredDate,
  dateEditable = false,
}: MasterSlotWaitlistProps) {
  const { data: entries } = useWaitlist()
  const addMutation = useAddToWaitlist()
  const removeMutation = useRemoveFromWaitlist()
  const claimMutation = useClaimWaitlist()

  // When the day is editable the seed is only the INITIAL value; `date` below is the
  // single source of truth for both the dedup lookup and the submitted payload.
  const [date, setDate] = useState(desiredDate)
  useEffect(() => { setDate(desiredDate) }, [desiredDate])
  const effectiveDate = dateEditable ? date : desiredDate

  const existingEntry = entries?.find(
    (e) => e.masterId === masterId && e.serviceId === serviceId && e.desiredDate === effectiveDate,
  )

  const [timeFrom, setTimeFrom] = useState('')
  const [timeTo, setTimeTo] = useState('')

  const handleJoin = () => {
    // The backend column is NOT NULL (`waitlist_entries.desired_date`) and the DTO field is
    // @NotNull — an emptied native date input must never reach the API.
    if (!effectiveDate) return
    addMutation.mutate(
      {
        masterId,
        serviceId,
        desiredDate: effectiveDate,
        ...(timeFrom && timeTo ? { desiredTimeFrom: timeFrom, desiredTimeTo: timeTo } : {}),
      },
      { onSuccess: () => onOpenChange(false) },
    )
  }

  const handleLeave = () => {
    if (!existingEntry) return
    removeMutation.mutate(existingEntry.id, { onSuccess: () => onOpenChange(false) })
  }

  const isLoading = addMutation.isPending || removeMutation.isPending

  return (
    <ResponsiveSheet open={open} onOpenChange={onOpenChange} title="Очередь на слот" context="waitlist">
      <div className="space-y-4 px-1">
        <div className="space-y-1 text-sm">
          <p>
            <span className="text-text-muted">Мастер:</span> {masterDisplayName}
          </p>
          <p>
            <span className="text-text-muted">Услуга:</span> {serviceName}
          </p>
          {!dateEditable && (
            <p>
              <span className="text-text-muted">Дата:</span> {desiredDate}
            </p>
          )}
        </div>

        {dateEditable && (
          <div>
            <Label htmlFor="waitlist-date" className="text-xs">
              Желаемая дата
            </Label>
            <div className="mt-1">
              <Input
                id="waitlist-date"
                data-testid="waitlist-date"
                type="date"
                value={date}
                min={desiredDate}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
          </div>
        )}

        {existingEntry ? (
          <div className="space-y-3">
            <p className="text-sm font-medium text-primary">Вы в очереди</p>
            {existingEntry.status === 'OFFERED' && existingEntry.offerExpiresAt && (
              <div className="space-y-2 rounded-lg bg-state-warning/10 p-3" data-testid="waitlist-offer">
                <p className="text-sm font-medium text-state-warning">Освободился слот — успейте занять!</p>
                <Button
                  className="w-full"
                  onClick={() => claimMutation.mutate(existingEntry.id, { onSuccess: () => onOpenChange(false) })}
                  disabled={claimMutation.isPending}
                  data-testid="waitlist-claim"
                >
                  {claimMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Забронировать слот
                </Button>
              </div>
            )}
            <Button variant="outline" className="w-full" onClick={handleLeave} disabled={isLoading}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Покинуть очередь
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-text-muted">
              Нет свободных слотов. Встаньте в очередь — мы уведомим, когда появится место.
            </p>
            <div className="grid grid-cols-2 gap-3">
              {/* TimeInput is the canonical 24h-format picker used on the
                  schedule page. Native <input type="time"> rendered as 12h
                  on some iOS Safari / non-WebKit locales even with our
                  AM/PM-hiding CSS, so every time selector on the client
                  surface now goes through this single component. */}
              <div>
                <Label className="text-xs">С (необяз.)</Label>
                <div className="mt-1">
                  <TimeInput
                    value={timeFrom}
                    onChange={setTimeFrom}
                    aria-label="Желаемое время, с"
                  />
                </div>
              </div>
              <div>
                <Label className="text-xs">До (необяз.)</Label>
                <div className="mt-1">
                  <TimeInput
                    value={timeTo}
                    onChange={setTimeTo}
                    aria-label="Желаемое время, до"
                  />
                </div>
              </div>
            </div>
            <Button className="w-full" onClick={handleJoin} disabled={isLoading}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Встать в очередь
            </Button>
          </div>
        )}
      </div>
    </ResponsiveSheet>
  )
}
