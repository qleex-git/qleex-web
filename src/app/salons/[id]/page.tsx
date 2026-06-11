import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import { publicFetch } from '@/lib/server/public-api'
import { salonMetadata } from '@/lib/server/metadata'
import { SalonDetailClient } from './client'
import type { Salon } from '@/types/api'
import type { Metadata } from 'next'
import { JsonLd } from '@/components/seo/JsonLd'
import { salonSchema, breadcrumbSchema } from '@/lib/seo/schema'
import { isIndexableHost } from '@/lib/seo/host-gate'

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

  const emitSchema = salon.isActive !== false && (await isIndexableHost())

  // SalonDetailClient uses useSearchParams(); App Router requires a
  // Suspense boundary around any client component that reads search params.
  // F105: light skeleton fallback so the brief useSearchParams hold does not
  // paint a blank page on slow connections.
  return (
    <>
      {emitSchema && (
        <JsonLd
          id="schema-salon"
          data={[
            salonSchema(salon),
            breadcrumbSchema([
              { name: 'Главная', url: '/' },
              { name: 'Салоны', url: '/salons' },
              { name: salon.name, url: `/salons/${id}` },
            ]),
          ]}
        />
      )}
      <Suspense fallback={<SalonDetailFallback />}>
        <SalonDetailClient salonId={id} initialSalon={salon} />
      </Suspense>
    </>
  )
}

function SalonDetailFallback() {
  return (
    <div className="mx-auto max-w-5xl px-5 pt-8 sm:px-8">
      <div className="h-8 w-48 rounded-lg motion-shimmer" />
      <div className="mt-6 h-64 rounded-2xl motion-shimmer" />
    </div>
  )
}
