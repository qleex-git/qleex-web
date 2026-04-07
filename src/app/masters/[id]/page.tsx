import { notFound } from 'next/navigation'
import { publicFetch } from '@/lib/server/public-api'
import { masterMetadata } from '@/lib/server/metadata'
import { MasterDetailClient } from './client'
import type { MasterProfile } from '@/types/api'
import type { Metadata } from 'next'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function masterPath(id: string): string {
  return UUID_RE.test(id) ? `/masters/${id}` : `/masters/by-slug/${id}`
}

export async function generateMetadata(
  { params }: { params: Promise<{ id: string }> },
): Promise<Metadata> {
  const { id } = await params
  const master = await publicFetch<MasterProfile>(masterPath(id))
  if (!master) return { title: 'Мастер не найден — Qleex', robots: 'noindex, nofollow' }
  return masterMetadata(master, `/masters/${id}`)
}

export default async function MasterProfilePage(
  { params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> },
) {
  const { id } = await params
  const sp = await searchParams
  const master = await publicFetch<MasterProfile>(masterPath(id))
  if (!master) notFound()
  return <MasterDetailClient id={id} initialData={master} initialServiceId={sp.serviceId} />
}
