'use client'

import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { mastersApi } from '@/lib/api'
import { ShareProfileCard } from '@/components/master/ShareProfileCard'
import { ProfileCompleteness } from '@/components/master/ProfileCompleteness'
import { track } from '@/lib/analytics'

/**
 * Продвижение — the master's growth hub. Lives as a top-level nav entry (not behind the gear)
 * because sharing the booking link + completing the profile are the highest-leverage actions for
 * getting bookings. Phase A ships the share card + completeness; Phase C adds review-request,
 * the story-image/QR, the live public preview, trust/behavioural badges and share analytics.
 */
export default function PromotePage() {
  const { data: profile, isFetched } = useQuery({
    queryKey: ['master', 'me'],
    queryFn: () => mastersApi.getMyProfile().then((r) => r.data.data),
    staleTime: 30_000,
    retry: false,
  })

  useEffect(() => { track('promote_opened') }, [])

  const completeness = profile?.profileCompleteness

  return (
    <div className="max-w-3xl space-y-5">
      <div>
        <h1 className="font-display text-[24px] font-bold text-foreground">Продвижение</h1>
        <p className="mt-1 text-[13px] text-muted-foreground">
          Делитесь профилем и собирайте отзывы — так клиенты находят вас и записываются
        </p>
      </div>

      {profile?.slug && <ShareProfileCard slug={profile.slug} source="promote" />}

      {isFetched && profile && completeness != null && completeness < 100 && (
        <ProfileCompleteness completeness={completeness} profile={profile} source="promote" />
      )}
    </div>
  )
}
