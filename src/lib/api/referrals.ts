import { api } from './helpers'
import type { ApiResponse } from '@/types/api'

/**
 * Referral programme. Both endpoints 404/409 while the backend `app.referral.enabled`
 * is off; the frontend surface is additionally gated by NEXT_PUBLIC_REFERRAL_ENABLED.
 *
 * `spendable` / `rewardsSpendable` are SERVER truth derived from the payments feature
 * flag. While payments are off a `REFERRAL_REWARD` promo code is issued and stored but
 * `PromoCodeService` refuses to apply it — so the UI must read these fields and say so
 * plainly instead of rendering a bare «−X%» the product cannot honour today.
 */

export type ReferralStatus = 'ATTRIBUTED' | 'QUALIFIED' | 'REWARDED' | 'REJECTED'

export interface ReferralReward {
  code: string
  /** Pre-formatted by the backend, e.g. «15%» or «500 ₽». */
  discountLabel: string
  /** ISO instant; `null` when the reward does not expire. */
  validUntil?: string | null
  spendable: boolean
}

export interface MyReferral {
  code: string
  /** Absolute client URL carrying `?ref=CODE`, built by the backend. */
  shareUrl: string
  invitedCount: number
  qualifiedCount: number
  rewardedCount: number
  friendDiscountLabel: string
  rewardDiscountLabel: string
  rewardsSpendable: boolean
  rewards: ReferralReward[]
}

export interface ClaimReferralResult {
  status: ReferralStatus
  friendDiscountLabel: string
  spendable: boolean
}

export const referralsApi = {
  /** The personal invite code is created LAZILY on the first call. */
  me: () => api.get<ApiResponse<MyReferral>>('/app/referrals/me'),

  claim: (code: string) =>
    api.post<ApiResponse<ClaimReferralResult>>('/app/referrals/claim', { code }),
}
