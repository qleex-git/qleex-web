import { Metadata } from 'next'
import { redirect, notFound } from 'next/navigation'
import { MasterProfileClient } from './client'

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080'

async function fetchMasterBySlug(slug: string) {
  const res = await fetch(
    `${API_BASE}/api/v1/public/masters/by-slug/${encodeURIComponent(slug)}`,
    { redirect: 'manual', next: { revalidate: 300 } },
  )

  if (res.status === 301) {
    const location = res.headers.get('Location')
    const newSlug = location?.split('/').pop()
    return { _redirect: newSlug }
  }

  if (!res.ok) return null

  const json = await res.json()
  return json.data ?? null
}

export async function generateMetadata(
  { params }: { params: Promise<{ slug: string }> }
): Promise<Metadata> {
  const { slug } = await params
  const result = await fetchMasterBySlug(slug)

  if (!result || result._redirect) {
    return { title: 'Мастер не найден — Qleex', robots: 'noindex, nofollow' }
  }

  const master = result
  const topServices = master.services
    ?.filter((s: any) => s.active)
    ?.slice(0, 3)
    ?.map((s: any) => s.title)
    ?.join(', ')

  const description = master.bio
    || (topServices ? `${topServices} в ${master.city}` : `Мастер красоты в ${master.city}`)

  const canonicalUrl = `https://qleex.com/m/${slug}`

  return {
    title: `${master.displayName} — Qleex`,
    description,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title: `${master.displayName} — Qleex`,
      description,
      type: 'profile',
      url: canonicalUrl,
      siteName: 'Qleex',
      ...(master.avatarUrl
        ? { images: [{ url: master.avatarUrl, width: 200, height: 200, alt: master.displayName }] }
        : {}),
    },
    twitter: {
      card: 'summary',
      title: `${master.displayName} — Qleex`,
      description,
      ...(master.avatarUrl ? { images: [master.avatarUrl] } : {}),
    },
    robots: master.active === false ? 'noindex, nofollow' : undefined,
  }
}

export default async function MasterBySlugPage(
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params
  const result = await fetchMasterBySlug(slug)

  if (!result) notFound()

  if (result._redirect) {
    redirect(`/m/${result._redirect}`)
  }

  return <MasterProfileClient initialMaster={result} slug={slug} />
}
