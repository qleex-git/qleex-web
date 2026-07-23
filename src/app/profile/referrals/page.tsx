'use client'

import { notFound } from 'next/navigation'
import { Gift, Users, CheckCircle2, Ticket, Info } from 'lucide-react'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { useMyReferral } from '@/hooks/useReferral'
import { isReferralEnabled } from '@/lib/features'
import { Card } from '@/components/ui/card'
import { ShareLinkCard } from '@/components/shared/ShareLinkCard'
import type { MyReferral, ReferralReward } from '@/lib/api/referrals'

const SHARE_TEXT = 'Записываюсь к мастерам через Qleex — присоединяйся'

/**
 * «Приглашайте друзей» — the visitor's personal invite code, the share affordance and the
 * state of every invitation they've sent.
 *
 * The honesty contract lives here: a referral reward is an ordinary promo code, and
 * `PromoCodeService` refuses every promo code while the payments rail is off. The page
 * therefore reads `rewardsSpendable` / `spendable` from the server — never a client-side
 * guess — and says «активируется вместе с оплатой картой» instead of dangling a «−X%» that
 * would fail at checkout today.
 */
export default function ReferralsPage() {
  // Build-time flag guard, mirroring the backend's REFERRAL_DISABLED, so a deep link can't
  // render half a feature.
  if (!isReferralEnabled()) notFound()

  return <ReferralsContent />
}

function ReferralsContent() {
  const authed = useRequireAuth()
  const { data, isLoading, isError } = useMyReferral(authed)

  if (!authed) return null

  return (
    <div className="mx-auto max-w-2xl space-y-4 px-5 pt-8 pb-8 sm:px-8">
      <div>
        <h1 className="font-display text-xl font-semibold text-foreground">Приглашайте друзей</h1>
        <p className="mt-1 text-sm text-text-muted">
          Отправьте личную ссылку — друг получит скидку на первую запись, вы получите свою,
          когда друг сходит к мастеру.
        </p>
      </div>

      {isLoading && (
        <div data-testid="referral-skeleton" className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-28 w-full rounded-2xl motion-shimmer" />
          ))}
        </div>
      )}

      {isError && (
        <p
          data-testid="referral-error"
          className="rounded-2xl border border-state-error/20 bg-state-error/5 px-4 py-3 text-sm text-state-error"
        >
          Не удалось загрузить реферальную программу. Обновите страницу.
        </p>
      )}

      {!isLoading && !isError && data && <ReferralBody data={data} />}
    </div>
  )
}

function ReferralBody({ data }: { data: MyReferral }) {
  return (
    <>
      <Card padding="md" gap="none">
        <p className="text-xs uppercase tracking-[0.06em] text-text-muted">Ваш код</p>
        <p
          data-testid="referral-code"
          className="mt-1 font-mono text-2xl font-bold tracking-[0.08em] text-foreground"
        >
          {data.code}
        </p>
        <p className="mt-2 text-sm text-text-secondary">
          Друг вводит его не вручную — код уже зашит в ссылку ниже.
        </p>
      </Card>

      <ShareLinkCard
        testId="referral-share-card"
        url={data.shareUrl}
        shareText={SHARE_TEXT}
        title="Ваша ссылка-приглашение"
        subtitle="Кто перейдёт по ней и зарегистрируется — станет вашим приглашённым"
        source="referrals_page"
      />

      {/* Server truth, not a client guess: while payments are off NEITHER the friend's
          discount NOR the reward can be applied to a booking. Say it once, plainly. */}
      {!data.rewardsSpendable && (
        <div
          data-testid="referral-not-spendable"
          className="flex items-start gap-2.5 rounded-2xl bg-surface-tinted px-4 py-3 text-sm text-text-secondary"
        >
          <Info size={16} className="mt-0.5 shrink-0 text-text-muted" />
          <p>
            Скидки по программе пока нельзя потратить — оплата на платформе ещё не
            запущена. Приглашения и награды копятся уже сейчас, а скидка{' '}
            <span className="font-medium text-foreground">
              активируется вместе с оплатой картой
            </span>
            .
          </p>
        </div>
      )}

      <Card padding="md" gap="none">
        <p className="text-sm font-semibold text-foreground">Ваши приглашения</p>
        <div className="mt-3 grid grid-cols-3 gap-3">
          <Stat testId="referral-stat-invited" icon={Users} value={data.invitedCount} label="Пришли" />
          <Stat
            testId="referral-stat-qualified"
            icon={CheckCircle2}
            value={data.qualifiedCount}
            label="Сходили"
          />
          <Stat testId="referral-stat-rewarded" icon={Gift} value={data.rewardedCount} label="Награды" />
        </div>
      </Card>

      <Card padding="md" gap="none">
        <p className="text-sm font-semibold text-foreground">Мои награды</p>
        {data.rewards.length === 0 ? (
          <p data-testid="referral-rewards-empty" className="mt-2 text-sm text-text-muted">
            Наград пока нет. Она появится здесь, когда приглашённый друг сходит на первую
            запись.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {data.rewards.map((reward) => (
              <RewardRow key={reward.code} reward={reward} />
            ))}
          </ul>
        )}
      </Card>
    </>
  )
}

function Stat({
  testId,
  icon: Icon,
  value,
  label,
}: {
  testId: string
  icon: typeof Users
  value: number
  label: string
}) {
  return (
    <div data-testid={testId} className="rounded-xl bg-surface-tinted px-3 py-3 text-center">
      <Icon size={16} className="mx-auto text-text-muted" />
      <p className="mt-1 text-xl font-semibold text-foreground">{value}</p>
      <p className="text-xs text-text-muted">{label}</p>
    </div>
  )
}

function RewardRow({ reward }: { reward: ReferralReward }) {
  return (
    <li
      data-testid={`referral-reward-${reward.code}`}
      className="flex items-start gap-3 rounded-xl bg-surface-tinted px-3 py-3"
    >
      <Ticket size={16} className="mt-0.5 shrink-0 text-text-muted" />
      <div className="min-w-0">
        <p className="font-mono text-sm font-semibold text-foreground">{reward.code}</p>
        {/* The percentage NEVER stands alone while the reward is dormant — the caveat is
            part of the same sentence, not a footnote somewhere else on the page. */}
        <p className="mt-0.5 text-xs text-text-secondary">
          {reward.spendable
            ? `Скидка ${reward.discountLabel} на запись`
            : `Скидка ${reward.discountLabel} — пока нельзя потратить, активируется вместе с оплатой картой`}
        </p>
        {reward.validUntil && (
          <p className="mt-0.5 text-xs text-text-muted">
            Действует до {new Date(reward.validUntil).toLocaleDateString('ru-RU')}
          </p>
        )}
      </div>
    </li>
  )
}
