import { useQuery } from '@tanstack/react-query'
import { referralsApi } from '@/lib/api'

/**
 * Referral programme reads. Gated by NEXT_PUBLIC_REFERRAL_ENABLED (FE) +
 * `app.referral.enabled` (BE, 409 REFERRAL_DISABLED when off).
 *
 * The claim mutation deliberately does NOT live here: it is fired once, outside React
 * Query, by `<ReferralCaptureMount>` right after the first successful login — see
 * `src/lib/referral-capture.ts` for why attribution is a replay and not an auth-DTO field.
 */

export const MY_REFERRAL_KEY = ['app', 'referrals', 'me'] as const

export function useMyReferral(enabled = true) {
  return useQuery({
    queryKey: MY_REFERRAL_KEY,
    queryFn: () => referralsApi.me().then((r) => r.data.data),
    // The counters move only when an invitee completes a booking — no reason to refetch
    // on every focus.
    staleTime: 5 * 60 * 1000,
    enabled,
  })
}
