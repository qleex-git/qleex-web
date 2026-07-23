'use client'

import { useEffect } from 'react'
import { Card } from '@/components/ui/card'
import { useQuery } from '@tanstack/react-query'
import { mastersApi } from '@/lib/api'
import { useMasterStats } from '@/hooks/useMasterStats'
import { ShareProfileCard } from '@/components/master/ShareProfileCard'
import { ProfileSetupCard } from '@/components/master/ProfileSetupCard'
import { MasterPublicPreview } from '@/components/master/MasterPublicPreview'
import { CollectReviewsCard } from '@/components/master/CollectReviewsCard'
import { MasterBehavioralBadges } from '@/components/master/MasterBehavioralBadges'
import { SharedLinkStatsCard } from '@/components/master/SharedLinkStatsCard'
import { ShareAssetsCard } from '@/components/master/ShareAssetsCard'
import { PromoSlotCard } from '@/components/master/PromoSlotCard'
import { ModerationBanner } from '@/components/master/ModerationBanner'
import { ContentStudio } from '@/components/master/ContentStudio'
import { useMilestoneToasts } from '@/hooks/useMilestoneToasts'
import { isContentEnabled } from '@/lib/features'
import { track } from '@/lib/analytics'
import Link from 'next/link'
import { Star, MessageSquare, CheckCircle2, Heart, Clock, Rocket } from 'lucide-react'

/**
 * Продвижение — the master's growth hub. A top-level nav entry (not behind the gear) because the
 * highest-leverage actions for getting bookings are sharing the booking link + collecting reviews
 * + completing the profile. Surfaces: share (with ?source=shared attribution), a social-proof
 * strip, the booking QR, and the actionable completeness checklist.
 */
export default function PromotePage() {
  const { data: profile, isFetched } = useQuery({
    queryKey: ['master', 'me'],
    queryFn: () => mastersApi.getMyProfile().then((r) => r.data.data),
    staleTime: 30_000,
    retry: false,
  })
  const { data: stats } = useMasterStats()

  useEffect(() => { track('promote_opened') }, [])
  useMilestoneToasts(stats, profile)

  const completeness = profile?.profileCompleteness
  const months = stats ? Math.max(1, Math.floor(stats.memberSinceDays / 30)) : null

  // A brand-new master has no reviews / completed visits yet → most growth cards
  // self-hide and the zeroed social-proof strip reads as a near-blank page. Show a
  // purposeful "getting started" state instead (empty-state best practice).
  const hasActivity = (stats?.reviewCount ?? 0) > 0 || (stats?.completedBookings ?? 0) > 0
  const notApproved = !!profile?.moderationStatus && profile.moderationStatus !== 'APPROVED'

  // delta = trailing-7d momentum ("+N за неделю"), the dynamic signal next to the static total.
  const proof: { icon: React.ElementType; value: string; label: string; delta?: number }[] = stats ? [
    { icon: Star, value: stats.averageRating ? stats.averageRating.toFixed(1) : '—', label: 'рейтинг' },
    { icon: MessageSquare, value: String(stats.reviewCount), label: 'отзывов', delta: stats.reviewsLast7d },
    { icon: CheckCircle2, value: String(stats.completedBookings), label: 'визитов', delta: stats.bookingsLast7d },
    { icon: Heart, value: String(stats.favoritesCount), label: 'в избранном' },
    { icon: Clock, value: `${months} мес.`, label: 'на Qleex' },
  ] : []

  return (
    <div className="max-w-3xl space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">Продвижение</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Делитесь профилем и собирайте отзывы — так клиенты находят вас и записываются
        </p>
      </div>

      {/* Moderation status — growth tools only matter once the profile is live. */}
      {profile && (
        <ModerationBanner
          status={profile.moderationStatus}
          reasonCategory={profile.moderationReasonCategory}
          reasonNote={profile.moderationReasonNote}
        />
      )}

      {/* Getting-started state for a fresh master — meaningful fallback instead of
          a page full of zeros (heading + motivation + primary CTA). */}
      {isFetched && profile && !hasActivity && (
        <div className="rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/5 to-accent/5 p-5">
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Rocket size={16} />
            </span>
            <h2 className="font-display text-xl font-semibold text-foreground">Расскажите о себе первым клиентам</h2>
          </div>
          <p className="mt-1.5 text-sm text-foreground/60">
            {profile.moderationStatus === 'DRAFT'
              ? 'Заполните профиль — после этого мы отправим его на проверку. Подготовьте услуги, расписание и адрес.'
              : notApproved
                ? 'Профиль на проверке (обычно ≤1 рабочего дня). После публикации он появится в каталоге, а ссылку и QR-код можно будет отправлять клиентам.'
                : 'Поделитесь ссылкой на профиль — первые отзывы и бейджи появятся после первых записей.'}
          </p>
          {completeness != null && completeness < 100 && (
            <Link
              href="/master/profile"
              onClick={() => track('promote_finish_profile_clicked')}
              className="mt-3 inline-flex items-center rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary/90"
            >
              Заполнить профиль
            </Link>
          )}
        </div>
      )}

      {/* Social-proof strip — pride + value, from the master's own stats. Hidden
          until there's real activity so a new master doesn't see a wall of zeros. */}
      {hasActivity && proof.length > 0 && (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {proof.map(({ icon: Icon, value, label, delta }) => (
            <Card key={label} variant="flat" padding="none" className="relative p-3 text-center">
              {delta != null && delta > 0 && (
                <span className="absolute right-1.5 top-1.5 rounded-full bg-state-success/10 px-1.5 py-0.5 text-2xs font-semibold leading-none text-state-success">
                  +{delta}
                </span>
              )}
              <Icon size={16} className="mx-auto text-primary" />
              <p className="mt-1 text-base font-bold text-foreground leading-none">{value}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{label}</p>
            </Card>
          ))}
        </div>
      )}

      {/* Marketing-controlled promo (flagged, dismissable). */}
      <PromoSlotCard />

      {/* Behavioral badges — earned-by-activity signals (responds_fast / frequently_booked / top_of_week). */}
      <MasterBehavioralBadges badges={stats?.behavioralBadges} />

      {/* Attribution payoff — "N записей с вашей ссылки" closes the share loop. */}
      <SharedLinkStatsCard sharedBookings={stats?.sharedBookings} />

      {/* #1 growth lever — reviews → catalog ranking → bookings. */}
      <CollectReviewsCard />

      {profile && <MasterPublicPreview profile={profile} />}

      {/* Share surfaces only AFTER approval — the public profile + QR 404 while
          PENDING, so showing them would hand the master dead links. */}
      {profile?.slug && !notApproved && <ShareProfileCard slug={profile.slug} source="promote" />}

      {/* Visual share assets — branded QR + one-tap story image (unified card). */}
      {profile && !notApproved && <ShareAssetsCard profile={profile} />}

      {/* Контент-студия — ready-to-post captions for the booking link (moved here from a standalone
          page). Share-adjacent, so it sits with the other promotion assets and only once approved. */}
      {isContentEnabled() && profile && !notApproved && <ContentStudio />}

      {isFetched && profile && <ProfileSetupCard profile={profile} source="promote" />}
    </div>
  )
}
