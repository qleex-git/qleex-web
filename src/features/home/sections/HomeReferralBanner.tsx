'use client'

import Link from 'next/link'
import { Gift } from 'lucide-react'
import type { MyReferral } from '@/lib/api/referrals'

/**
 * Homepage entry point into the referral programme, for a signed-in visitor only
 * (an anonymous visitor has no code to share).
 *
 * ── The honesty contract ────────────────────────────────────────────────────
 * A referral reward is an ordinary promo code, and `PromoCodeService` refuses every
 * promo code while `app.payments.enabled=false`. So the banner reads SERVER truth —
 * `rewardsSpendable`, computed by the backend from the payments flag — and never a
 * client-side guess:
 *
 *   - `rewardsSpendable === true`  → the real labels, exactly as the server phrased
 *     them (`friendDiscountLabel` / `rewardDiscountLabel`).
 *   - `rewardsSpendable === false` → NO figure appears anywhere in the banner. Not a
 *     struck-through one, not a "soon −15%". It states that rewards accrue now and
 *     become spendable together with card payment, and lets `/profile/referrals`
 *     carry the detail. A bare «−X%» on the homepage is a promise the product
 *     cannot honour at checkout today.
 *
 * The component is intentionally pure — the fetch and the eligibility gate live in
 * `CtaBannerSection`, which owns the slot and must know whether this banner will
 * render anything before it decides to yield the slot.
 */
export function HomeReferralBanner({ data }: { data: MyReferral }) {
  const spendable = data.rewardsSpendable

  return (
    <section
      data-testid="home-referral-banner"
      className="py-16 text-center sm:py-24"
      style={{
        background: `
          radial-gradient(ellipse 70% 60% at 20% 60%, rgba(var(--q-primary-rgb), 0.12) 0%, transparent 60%),
          radial-gradient(ellipse 50% 50% at 80% 60%, rgba(var(--q-accent-rgb), 0.08) 0%, transparent 50%),
          linear-gradient(180deg, var(--q-surface-base) 0%, var(--wash-tint) 15%, var(--wash-1) 35%, var(--wash-3) 65%, var(--wash-4) 85%, var(--q-surface-base) 100%)
        `,
      }}
    >
      <div className="mx-auto max-w-2xl px-5 sm:px-8">
        <Gift aria-hidden="true" size={28} className="mx-auto text-primary" />
        <h2 className="mt-4 font-display text-2xl font-semibold text-foreground sm:text-3xl lg:text-4xl">
          Приглашайте друзей
        </h2>
        <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-text-secondary sm:text-base">
          {spendable
            ? `Друг получит скидку ${data.friendDiscountLabel} на первую запись, вы — ${data.rewardDiscountLabel}, когда он сходит к мастеру.`
            : 'Отправьте личную ссылку — приглашения засчитываются уже сейчас, а скидки по программе можно будет потратить вместе с оплатой картой.'}
        </p>
        <div className="mt-8 flex justify-center">
          <Link
            href="/profile/referrals"
            data-testid="home-referral-cta"
            className="rounded-full bg-foreground px-8 py-3.5 text-sm font-bold text-background transition-transform duration-200 hover:scale-[1.03] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            Пригласить друга
          </Link>
        </div>
      </div>
    </section>
  )
}
