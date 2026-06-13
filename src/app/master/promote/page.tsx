'use client'

import { useEffect } from 'react'
import Image from 'next/image'
import { useQuery } from '@tanstack/react-query'
import { mastersApi } from '@/lib/api'
import { useMasterStats } from '@/hooks/useMasterStats'
import { ShareProfileCard } from '@/components/master/ShareProfileCard'
import { ProfileCompleteness } from '@/components/master/ProfileCompleteness'
import { track } from '@/lib/analytics'
import { Star, MessageSquare, CheckCircle2, Heart, Clock, Download } from 'lucide-react'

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

      {profile?.slug && <ShareProfileCard slug={profile.slug} source="promote" />}

      {/* Booking QR — for a salon stand / business card. */}
      {profile && (
        <div className="rounded-2xl border border-border-rest bg-white p-4">
          <div className="flex items-center gap-5">
            <Image
              src={`/api/masters/${profile.id}/qr`}
              alt="QR-код для записи"
              width={104}
              height={104}
              unoptimized
              className="h-[104px] w-[104px] rounded-xl border border-border-rest bg-white"
            />
            <div className="space-y-1.5">
              <p className="text-[14px] font-semibold text-foreground">QR-код для записи</p>
              <p className="text-[12px] text-muted-foreground">Распечатайте для визитки или стойки в салоне</p>
              <a
                href={`${process.env.NEXT_PUBLIC_API_URL}/api/v1/public/masters/${profile.id}/qr`}
                download="qleex-qr.png"
                onClick={() => track('share_tapped', { source: 'promote', method: 'qr', slug: profile.slug })}
                className="inline-flex items-center gap-2 rounded-xl border border-border-rest px-3 py-2 text-[13px] font-medium text-foreground transition-colors hover:bg-surface-tinted"
              >
                <Download size={15} /> Скачать PNG
              </a>
            </div>
          </div>
        </div>
      )}

      {isFetched && profile && completeness != null && completeness < 100 && (
        <ProfileCompleteness completeness={completeness} profile={profile} source="promote" />
      )}
    </div>
  )
}
