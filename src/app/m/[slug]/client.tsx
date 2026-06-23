'use client'

import { useEffect, useRef } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useMasterBySlug } from '@/hooks/useMasters'
import { useMasterReviews } from '@/hooks/useReviews'
import { MasterProfilePage } from '@/features/master-profile/MasterProfilePage'
import { track } from '@/lib/analytics'
import type { MasterProfile } from '@/types/api'

interface Props {
  initialMaster: MasterProfile
  slug: string
  /** T2.3 — service-scoped share link (/m/{slug}?serviceId=…) pre-selects this service in the sheet. */
  initialServiceId?: string
}

export function MasterProfileClient({ initialMaster, slug, initialServiceId }: Props) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const redirectedRef = useRef(false)
  const { data: master } = useMasterBySlug(slug, initialMaster)
  const currentMaster = master ?? initialMaster
  const { data: reviews } = useMasterReviews(currentMaster.id)

  useEffect(() => {
    if (redirectedRef.current) return
    const masterSlug = currentMaster.slug
    if (!masterSlug || masterSlug === slug) return
    redirectedRef.current = true
    track('slug_redirected', { from: slug, to: masterSlug, masterId: currentMaster.id })
    // Preserve the query string (e.g. `?serviceId=…&source=rebook`) across the
    // canonical-slug redirect — otherwise a pre-selected service / booking
    // context is lost when a master's slug has changed.
    const qs = searchParams.toString()
    router.replace(qs ? `/m/${masterSlug}?${qs}` : `/m/${masterSlug}`)
  }, [currentMaster.slug, slug, router, currentMaster.id, searchParams])

  return (
    <MasterProfilePage
      master={currentMaster}
      reviews={reviews}
      masterId={currentMaster.id}
      source="vanity"
      initialServiceId={initialServiceId}
    />
  )
}
