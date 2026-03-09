'use client'

import { use } from 'react'
import { useSearchParams } from 'next/navigation'
import { useMaster } from '@/hooks/useMasters'
import { useMasterReviews } from '@/hooks/useReviews'
import { MasterProfileView, MasterProfileSkeleton, MasterNotFound } from '@/components/shared/MasterProfileView'

export default function MasterProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const searchParams = useSearchParams()
  const initialServiceId = searchParams.get('serviceId') ?? undefined
  const { data: master, isLoading, error } = useMaster(id)
  const { data: reviews } = useMasterReviews(id)

  if (isLoading) return <MasterProfileSkeleton />
  if (error || !master) return <MasterNotFound />

  return <MasterProfileView master={master} reviews={reviews} masterId={id} source="id" initialServiceId={initialServiceId} />
}
