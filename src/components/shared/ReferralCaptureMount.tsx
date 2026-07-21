'use client'

import { useEffect, useRef } from 'react'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth'
import { referralsApi } from '@/lib/api'
import { isReferralEnabled } from '@/lib/features'
import {
  captureReferralCode,
  clearPendingReferralCode,
  isReferralDomainRejection,
  readPendingReferralCode,
} from '@/lib/referral-capture'

/**
 * Headless. Two jobs, in this order:
 *
 *  1. **Capture** — on first client render, read `?ref=CODE` off the landing URL and
 *     persist it (localStorage, see `referral-capture.ts`). This runs while the visitor is
 *     still anonymous; the signup then bounces through OTP / Telegram / OAuth and lands
 *     back on some other URL, which is exactly why the code has to be remembered rather
 *     than threaded through the auth request.
 *
 *  2. **Claim** — the moment the session becomes authenticated with an access token in
 *     memory, replay the code to `POST /app/referrals/claim` exactly once.
 *
 * **Failure is silent by design.** The backend accepts a claim only from a genuinely new
 * account (created inside `app.referral.claim-window-hours`, zero completed bookings, not
 * the code's own owner). Someone who already had an account and happened to click a
 * friend's link did nothing wrong — showing them a red "referral rejected" toast would be
 * a scary non-event. Any decided REFERRAL_* rejection drops the capture quietly; only a
 * transient failure (network / 5xx) keeps it for the next session to retry.
 */
export function ReferralCaptureMount() {
  const enabled = isReferralEnabled()
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const accessToken = useAuthStore((s) => s.accessToken)
  const claimedRef = useRef(false)

  // 1. Capture — once per page load, from the URL the visitor actually landed on.
  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return
    captureReferralCode(window.location.search)
  }, [enabled])

  // 2. Claim — on the anonymous → authenticated edge (and on a reload that restores a
  //    session before the capture was ever replayed).
  useEffect(() => {
    if (!enabled) return
    if (!isAuthenticated || !accessToken) return
    if (claimedRef.current) return

    const code = readPendingReferralCode()
    if (!code) return

    claimedRef.current = true
    ;(async () => {
      try {
        const result = (await referralsApi.claim(code)).data.data
        clearPendingReferralCode()
        if (!result) return
        // Honesty: the invite discount is an ordinary promo code, and promo codes are
        // refused while payments are off. Say which one it is instead of promising a
        // discount that would fail at checkout today.
        toast.success(
          result.spendable
            ? `Приглашение принято — скидка ${result.friendDiscountLabel} на первую запись`
            : `Приглашение принято. Скидка ${result.friendDiscountLabel} активируется вместе с оплатой картой`,
        )
      } catch (err) {
        if (isReferralDomainRejection(err)) {
          // Decided "no" — nothing to retry, nothing to tell the user.
          clearPendingReferralCode()
        } else {
          // Transient — keep the capture and let a later session try again.
          claimedRef.current = false
        }
      }
    })()
  }, [enabled, isAuthenticated, accessToken])

  return null
}
