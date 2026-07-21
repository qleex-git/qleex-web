'use client'

import { useCallback, useMemo, useState } from 'react'
import { CalendarClock } from 'lucide-react'
import { WaitlistSheet } from '@/components/shared/WaitlistSheet'
import { useWaitlistLateAuth } from '@/hooks/useWaitlistLateAuth'
import { usePublicAvailability } from '@/hooks/usePublicAvailability'
import { isWaitlistEnabled } from '@/lib/features'
import { track } from '@/lib/analytics'

/** Minimal shape this CTA needs — structurally satisfied by `MasterService`. */
interface WaitlistService {
  readonly id: string
  readonly title: string
}

interface ProfileWaitlistCtaProps {
  readonly masterId: string
  readonly masterDisplayName: string
  readonly services: readonly WaitlistService[]
  /** Owned by the profile page — the SAME selection the «Записаться» CTA uses. */
  readonly selectedServiceId: string | null
  /** Scroll to + shake the services section (the page's existing "pick one first" affordance). */
  readonly onNeedService: () => void
}

/** Local calendar day, not UTC — 'sv' formats as ISO YYYY-MM-DD (parity with useBookingFlow.today). */
function today(): string {
  return new Date().toLocaleDateString('sv')
}

/**
 * How far ahead «no near-term availability» is measured. Two weeks is the span a
 * client planning a beauty appointment actually treats as "soon"; a master whose
 * next opening is beyond it is, from the visitor's point of view, unbookable.
 */
const HORIZON_DAYS = 14

function daysFromToday(n: number): string {
  const d = new Date()
  d.setDate(d.getDate() + n)
  return d.toLocaleDateString('sv')
}

/**
 * «Встать в очередь» on the master profile.
 *
 * Until now the profile page had ZERO waitlist references: a visitor looking at a fully-booked
 * master had no way to signal demand — the only waitlist entry point was inside BookingSheet's
 * no-slots state, which requires walking the whole booking flow to reach.
 *
 * SERVICE SELECTION — the blocker was that `waitlistContext` (useBookingFlow) requires
 * `service?.id`, and `AddToWaitlistDto.serviceId` is `@field:NotNull` with
 * `WaitlistEntry.service` mapped `nullable = false`, so serviceId cannot be dropped. Rather than
 * add a SECOND service picker inside the shared sheet (which would fork the discriminated union,
 * duplicate ServicesSection's UI, and change a component BookingSheet + the catalog also render),
 * this reuses the profile page's EXISTING `selectedServiceId` state and its existing
 * scroll-and-shake "pick a service first" affordance. Nothing shared changes shape.
 *
 * AUTH — deliberately NOT gated on `isAuthenticated`. See `useWaitlistLateAuth` for why the
 * per-slot waitlist needs a user at all and why the CTA still renders for anonymous visitors.
 *
 * AVAILABILITY — the CTA is for a master the visitor CANNOT book soon. Rendered next to a
 * calendar full of free days it is noise, and it cannibalises an ordinary booking. The gate is
 * `GET /public/masters/{id}/availability` (already used by BookingStepDate's calendar, and
 * react-query-shared with it under the `['availability', …]` key): the backend returns one row
 * per day with OPEN / CLOSED / FULLY_BOOKED, so "no OPEN day inside the horizon" is a direct,
 * request-cheap read of "nothing bookable soon". No new endpoint.
 *
 * Honest limitation, inherited from that endpoint: for a master WITHOUT the opt-in daily booking
 * cap, a working day whose every gap is already taken still reports OPEN (the hot public path
 * deliberately does not run the slot engine — see MasterAvailabilityQueryService). The truly
 * per-slot answer only exists behind `/slots?date=&serviceId=`, i.e. one request per day per
 * service — a fan-out the profile does not make and should not start making. So this gate is
 * CONSERVATIVE by construction: it never offers a queue to a master who is plainly free, and it
 * may stay silent for a capless master who is de-facto full. Under-showing a secondary CTA is the
 * cheaper error than over-showing it on every profile, and the BookingSheet no-slots waitlist
 * entry point still catches that case at the exact moment it is proven.
 *
 * The CTA also stays hidden while the grid is still loading — a flash-then-vanish CTA on a master
 * with free days is worse than a CTA that appears a beat late on a busy one.
 */
export function ProfileWaitlistCta({
  masterId,
  masterDisplayName,
  services,
  selectedServiceId,
  onNeedService,
}: ProfileWaitlistCtaProps) {
  const { withAuth } = useWaitlistLateAuth()
  const [open, setOpen] = useState(false)

  const { from, to } = useMemo(() => ({ from: today(), to: daysFromToday(HORIZON_DAYS - 1) }), [])
  const { data: availability } = usePublicAvailability(masterId, from, to)
  // `undefined` = not answered yet → treat as "might be free" and stay hidden.
  const hasNearTermOpening = availability?.some((d) => d.status === 'OPEN') ?? true

  const selected = services.find((s) => s.id === selectedServiceId)

  const handleClick = useCallback(() => {
    if (!selected) {
      onNeedService()
      return
    }
    track('waitlist_cta_clicked', { masterId, serviceId: selected.id, surface: 'master_profile' })
    withAuth(() => setOpen(true))
  }, [selected, onNeedService, withAuth, masterId])

  // Flag gate (dark launch) + nothing to queue for + the master is bookable soon anyway.
  if (!isWaitlistEnabled() || services.length === 0 || hasNearTermOpening) return null

  return (
    <>
      <button
        type="button"
        data-testid="profile-waitlist-cta"
        onClick={handleClick}
        className="mt-4 flex w-full items-center gap-3 rounded-2xl border border-border-rest bg-surface-tinted px-4 py-3 text-left transition-colors hover:border-primary/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        <CalendarClock className="size-5 shrink-0 text-primary" aria-hidden="true" />
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-foreground">Нет удобного времени?</span>
          <span className="block text-xs text-text-muted">
            {selected
              ? `Встать в очередь — «${selected.title}»`
              : 'Выберите услугу и встаньте в очередь — уведомим о свободном слоте'}
          </span>
        </span>
      </button>

      {selected && (
        <WaitlistSheet
          open={open}
          onOpenChange={setOpen}
          masterId={masterId}
          masterDisplayName={masterDisplayName}
          serviceId={selected.id}
          serviceName={selected.title}
          desiredDate={today()}
          dateEditable
        />
      )}
    </>
  )
}
