'use client'

import { useMaster } from '@/hooks/useMasters'
import { useMasterReviews } from '@/hooks/useReviews'
import { MasterProfileView, MasterProfileSkeleton } from '@/components/shared/MasterProfileView'
import type { MasterProfile } from '@/types/api'

interface Props {
  id: string
  initialData: MasterProfile
  initialServiceId?: string
}

export function MasterDetailClient({ id, initialData, initialServiceId }: Props) {
  const { data: master, isLoading } = useMaster(id, initialData)
  const { data: reviews } = useMasterReviews(id)

  if (isLoading && !master) return <MasterProfileSkeleton />

  return (
    <MasterProfileView
      master={master ?? initialData}
      reviews={reviews}
      masterId={id}
      source="id"
      initialServiceId={initialServiceId}
    />
  )
}
