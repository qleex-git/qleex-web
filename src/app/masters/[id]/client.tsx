'use client'

import { useMaster, useMasterBySlug } from '@/hooks/useMasters'
import { useMasterReviews } from '@/hooks/useReviews'
import { MasterProfilePage } from '@/features/master-profile/MasterProfilePage'
import { MasterProfileSkeleton } from '@/features/master-profile/MasterProfilePage.skeleton'
import type { MasterProfile } from '@/types/api'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

interface Props {
  id: string
  initialData: MasterProfile
  initialServiceId?: string
}

export function MasterDetailClient({ id, initialData, initialServiceId }: Props) {
  const isUuid = UUID_RE.test(id)
  const byId = useMaster(isUuid ? id : '', isUuid ? initialData : undefined)
  const bySlug = useMasterBySlug(!isUuid ? id : '', !isUuid ? initialData : undefined)
  const { data: master, isLoading } = isUuid ? byId : bySlug
  const masterId = master?.id ?? initialData.id
  const { data: reviews } = useMasterReviews(masterId)

  if (isLoading && !master) return <MasterProfileSkeleton />

  return (
    <MasterProfilePage
      master={master ?? initialData}
      reviews={reviews}
      masterId={masterId}
      source={isUuid ? 'id' : 'vanity'}
      initialServiceId={initialServiceId}
    />
  )
}
