'use client'

import { useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { useMasterBySlug } from '@/hooks/useMasters'
import { useMasterReviews } from '@/hooks/useReviews'
import { MasterProfileView } from '@/components/shared/MasterProfileView'
import { track } from '@/lib/analytics'
import type { MasterProfile } from '@/types/api'

interface Props {
  initialMaster: MasterProfile
  slug: string
}

export function MasterProfileClient({ initialMaster, slug }: Props) {
  const router = useRouter()
  const redirectedRef = useRef(false)
  const { data: master } = useMasterBySlug(slug, initialMaster)
  const currentMaster = master ?? initialMaster
  const { data: reviews } = useMasterReviews(currentMaster.id)

  useEffect(() => {
    if (redirectedRef.current) return
    const masterSlug = (currentMaster as MasterProfile & { slug?: string }).slug
    if (!masterSlug || masterSlug === slug) return
    redirectedRef.current = true
    track('slug_redirected', { from: slug, to: masterSlug, masterId: currentMaster.id })
    router.replace(`/m/${masterSlug}`)
  }, [(currentMaster as MasterProfile & { slug?: string }).slug, slug, router, currentMaster.id])

  return <MasterProfileView master={currentMaster} reviews={reviews} masterId={currentMaster.id} source="vanity" />
}
