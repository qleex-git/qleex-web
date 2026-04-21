import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import { publicFetch } from '@/lib/server/public-api'
import { salonMetadata } from '@/lib/server/metadata'
import { SalonDetailClient } from './client'
import type { Salon } from '@/types/api'
import type { Metadata } from 'next'

export async function generateMetadata(
  { params }: { params: Promise<{ id: string }> },
): Promise<Metadata> {
  const { id } = await params
  const salon = await publicFetch<Salon>(`/salons/${id}`)
  if (!salon) return { title: 'Салон не найден — Qleex', robots: 'noindex, nofollow' }
  return salonMetadata(salon)
}

export default async function SalonPublicPage(
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params
  const salon = await publicFetch<Salon>(`/salons/${id}`)
  if (!salon) notFound()
  // SalonDetailClient uses useSearchParams(); App Router requires a
  // Suspense boundary around any client component that reads search params.
  return (
    <Suspense fallback={null}>
      <SalonDetailClient salonId={id} initialSalon={salon} />
    </Suspense>
  )
}
