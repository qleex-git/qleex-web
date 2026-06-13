'use client'

import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { mastersApi } from '@/lib/api'
import { useMasterStats } from '@/hooks/useMasterStats'
import { ShareProfileCard } from '@/components/master/ShareProfileCard'
import { ProfileCompleteness } from '@/components/master/ProfileCompleteness'
import { MasterPublicPreview } from '@/components/master/MasterPublicPreview'
import { CollectReviewsCard } from '@/components/master/CollectReviewsCard'
import { BookingQrCard } from '@/components/master/BookingQrCard'
import { track } from '@/lib/analytics'
import { Star, MessageSquare, CheckCircle2, Heart, Clock } from 'lucide-react'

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

  const completeness = profile?.profileCompleteness
  const months = stats ? Math.max(1, Math.floor(stats.memberSinceDays / 30)) : null

  const proof: { icon: React.ElementType; value: string; label: string }[] = stats ? [
    { icon: Star, value: stats.averageRating ? stats.averageRating.toFixed(1) : '—', label: 'рейтинг' },
    { icon: MessageSquare, value: String(stats.reviewCount), label: 'отзывов' },
    { icon: CheckCircle2, value: String(stats.completedBookings), label: 'визитов' },
    { icon: Heart, value: String(stats.favoritesCount), label: 'в избранном' },
    { icon: Clock, value: `${months} мес.`, label: 'на Qleex' },
  ] : []

  return (
    <div className="max-w-3xl space-y-5">
      <div>
        <h1 className="font-display text-[24px] font-bold text-foreground">Продвижение</h1>
        <p className="mt-1 text-[13px] text-muted-foreground">
          Делитесь профилем и собирайте отзывы — так клиенты находят вас и записываются
        </p>
      </div>

      {/* Social-proof strip — pride + value, from the master's own stats. */}
      {proof.length > 0 && (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {proof.map(({ icon: Icon, value, label }) => (
            <div key={label} className="rounded-2xl border border-border-rest bg-white p-3 text-center">
              <Icon size={16} className="mx-auto text-primary" />
              <p className="mt-1 text-[16px] font-bold text-foreground leading-none">{value}</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">{label}</p>
            </div>
          ))}
        </div>
      )}

      {/* #1 growth lever — reviews → catalog ranking → bookings. */}
      <CollectReviewsCard />

      {profile && <MasterPublicPreview profile={profile} />}

      {profile?.slug && <ShareProfileCard slug={profile.slug} source="promote" />}

      {/* Booking QR — for a salon stand / business card. PNG download + print-to-PDF. */}
      {profile && <BookingQrCard masterId={profile.id} slug={profile.slug} />}

      {isFetched && profile && completeness != null && completeness < 100 && (
        <ProfileCompleteness completeness={completeness} profile={profile} source="promote" />
      )}
    </div>
  )
}
