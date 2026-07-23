'use client'

import { useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import { useQuery } from '@tanstack/react-query'
import { mastersApi } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { ResponsiveSheet } from '@/components/shared/ResponsiveSheet'
import { UserRoundCheck } from 'lucide-react'
import type { Booking } from '@/types/api'

const WalkInBookingSheet = dynamic(
  () => import('@/components/master/calendar/WalkInBookingSheet').then((m) => ({ default: m.WalkInBookingSheet })),
  { ssr: false },
)

interface RebookAtCheckoutProps {
  booking: Booking
  open: boolean
  /** Called when the master dismisses the nudge or finishes the rebook — closes the detail sheet too. */
  onClose: () => void
}

/**
 * Rebook-at-checkout nudge — surfaced to the master the moment a visit is marked COMPLETED.
 * One tap re-opens the walk-in flow pre-filled with the same client + their last service,
 * turning a finished visit into the next booking while the client is still in the chair. This
 * is the manual companion to the automated «Возврат клиентов» win-back engine. Reuses the
 * existing WalkInBookingSheet (the master create-booking flow) — no duplicate booking UI.
 */
export function RebookAtCheckout({ booking, open, onClose }: RebookAtCheckoutProps) {
  const [walkInOpen, setWalkInOpen] = useState(false)
  // A stable startsAt (captured once when the walk-in opens) — a fresh Date() each render would
  // re-trigger WalkInBookingSheet's reset effect and wipe the master's edits.
  const [walkInTime, setWalkInTime] = useState<Date | null>(null)

  // The master's own services power the walk-in service picker. Fetched only while the prompt is
  // open; shares the ['master','me'] cache key used elsewhere so it's usually already warm.
  const { data: profile } = useQuery({
    queryKey: ['master', 'me'],
    queryFn: () => mastersApi.getMyProfile().then((r) => r.data.data),
    staleTime: 30_000,
    retry: false,
    enabled: open,
  })
  const services = useMemo(() => profile?.services ?? [], [profile?.services])

  // Memoised so its identity is stable across renders (WalkInBookingSheet keys its reset effect on it).
  const presetClient = useMemo(
    () => ({ clientId: booking.clientId, name: booking.client?.name, lastServiceId: booking.service?.id }),
    [booking.clientId, booking.client?.name, booking.service?.id],
  )

  const clientName = booking.client?.name?.trim() || 'клиента'

  function openWalkIn() {
    setWalkInTime(new Date())
    setWalkInOpen(true)
  }

  return (
    <>
      <ResponsiveSheet
        open={open && !walkInOpen}
        onOpenChange={(o) => { if (!o) onClose() }}
        title="Визит завершён"
        context="rebook_at_checkout"
      >
        <div className="space-y-5 px-1 py-2 text-center">
          <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-primary/10">
            <UserRoundCheck className="size-7 text-primary" />
          </div>
          <div className="space-y-1">
            <p className="font-display text-xl font-semibold text-foreground">Записать {clientName} снова?</p>
            <p className="text-sm text-text-muted">
              Предложите следующую запись, пока клиент рядом — так клиенты возвращаются чаще.
            </p>
          </div>
          <div className="space-y-2">
            <Button className="w-full rounded-xl" onClick={openWalkIn} data-testid="rebook-checkout-confirm">
              Записать снова
            </Button>
            <Button variant="ghost" className="w-full" onClick={onClose} data-testid="rebook-checkout-dismiss">
              Не сейчас
            </Button>
          </div>
        </div>
      </ResponsiveSheet>

      {walkInOpen && (
        <WalkInBookingSheet
          open={walkInOpen}
          onOpenChange={(o) => { setWalkInOpen(o); if (!o) onClose() }}
          startsAt={walkInTime}
          services={services}
          presetClient={presetClient}
        />
      )}
    </>
  )
}
