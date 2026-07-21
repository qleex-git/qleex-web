'use client'

import { useCallback, useEffect, useRef } from 'react'
import { useAuthStore } from '@/stores/auth'
import { useAuthSheetStore } from '@/stores/auth-sheet'

/**
 * Late-auth gate for joining the master-slot waitlist.
 *
 * WHY a gate at all: unlike the CITY waitlist — whose row carries a nullable `user_id`
 * (`CityWaitlistSubscription.userId: UUID? = null`) and whose controller takes
 * `@AuthenticationPrincipal User?` — the per-slot waitlist genuinely REQUIRES a user:
 *  - `WaitlistEntry.client` is `@JoinColumn(name = "client_id", nullable = false) val client: User`
 *  - `WaitlistController.addToWaitlist` takes a non-null `@AuthenticationPrincipal user: User`
 *    and the whole `/api/v1/app/**` prefix is authenticated-only.
 * So an anonymous POST cannot be persisted; there is no anonymous shape to wire.
 *
 * WHAT this replaces: a hard `&& isAuthenticated` block that simply hid the CTA, leaving an
 * anonymous visitor with no way to signal demand. Instead we show the CTA to everyone and defer
 * the sign-in to the commit tap — the same C1 pattern used at the booking commit point in
 * `useBookingFlow.handleSelectSlot` and `SalonBookingSheet.commit`.
 *
 * The generation guard is load-bearing and copied deliberately: if the visitor DISMISSES the auth
 * sheet while an OTP verify is still in flight, the frozen `onComplete` closure would still fire on
 * the late-resolving verify and spontaneously perform the join they walked away from.
 * `authInFlightRef` marks "waiting on auth"; the effect below bumps `authGenRef` when the sheet
 * closes without completing, so the stale closure (which captured the old generation) no-ops.
 * On SUCCESS this never misfires — AuthSheet invokes `onComplete` synchronously (clearing the ref)
 * BEFORE the effect runs, so the generation stays matched.
 */
export function useWaitlistLateAuth(): { withAuth: (action: () => void) => void } {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const openAuth = useAuthSheetStore((s) => s.openAuth)
  const authSheetOpen = useAuthSheetStore((s) => s.open)

  const authInFlightRef = useRef(false)
  const authGenRef = useRef(0)

  useEffect(() => {
    if (!authSheetOpen && authInFlightRef.current) {
      authInFlightRef.current = false
      authGenRef.current += 1
    }
  }, [authSheetOpen])

  const withAuth = useCallback(
    (action: () => void) => {
      if (isAuthenticated) {
        action()
        return
      }
      authInFlightRef.current = true
      const gen = authGenRef.current
      openAuth({
        registrationContext: 'CLIENT',
        onComplete: () => {
          // Ignore a resurrected onComplete from an auth attempt the visitor dismissed —
          // its generation was bumped when the sheet closed.
          if (authGenRef.current !== gen) return
          authInFlightRef.current = false
          action()
        },
      })
    },
    [isAuthenticated, openAuth],
  )

  return { withAuth }
}
