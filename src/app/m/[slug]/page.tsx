import { Metadata } from 'next'
import { redirect, notFound } from 'next/navigation'
import { MasterProfileClient } from './client'
import type { MasterProfile } from '@/types/api'
import { JsonLd } from '@/components/seo/JsonLd'
import { masterSchema, breadcrumbSchema } from '@/lib/seo/schema'
import { isIndexableHost } from '@/lib/seo/host-gate'

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080'

type FetchResult = MasterProfile | { _redirect: string } | null

async function fetchMasterBySlug(slug: string): Promise<FetchResult> {
  const res = await fetch(
    `${API_BASE}/api/v1/public/masters/by-slug/${encodeURIComponent(slug)}`,
    { redirect: 'manual', next: { revalidate: 300 } },
  )

  if (res.status === 301) {
    const location = res.headers.get('Location')
    const newSlug = location?.split('/').pop() ?? slug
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

  if (!result || '_redirect' in result) {
    return { title: 'Мастер не найден — Qleex', robots: 'noindex, nofollow' }
  }

  const master = result
  const topServices = master.services
    ?.filter((s) => s.active)
    ?.slice(0, 3)
    ?.map((s) => s.title)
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
  {
    params,
    searchParams,
  }: {
    params: Promise<{ slug: string }>
    searchParams: Promise<Record<string, string | string[] | undefined>>
  }
) {
  const { slug } = await params
  const sp = await searchParams
  const result = await fetchMasterBySlug(slug)

  if (!result) notFound()

  if ('_redirect' in result) {
    // Preserve the query string across the canonical-slug redirect (e.g.
    // `?serviceId=…&source=rebook`) so a pre-selected service / booking context
    // survives. Mirrors the client guard in ./client.tsx.
    const qs = new URLSearchParams()
    for (const [key, value] of Object.entries(sp)) {
      if (Array.isArray(value)) value.forEach((v) => qs.append(key, v))
      else if (value != null) qs.set(key, value)
    }
    const query = qs.toString()
    redirect(query ? `/m/${result._redirect}?${query}` : `/m/${result._redirect}`)
  }

  // T2.3 — a service-scoped share link (/m/{slug}?source=shared&serviceId=…) pre-selects that service
  // in the booking sheet, matching /masters/[id]. The slug route previously dropped serviceId entirely
  // (read only inside the canonical-redirect branch), so the existing initialServiceId prop was dead here.
  const serviceIdParam = Array.isArray(sp.serviceId) ? sp.serviceId[0] : sp.serviceId

  // JSON-LD только на индексируемом хосте и только для активного профиля
  // (зеркалит robots:noindex для master.active === false выше).
  const emitSchema = result.active !== false && (await isIndexableHost())

  return (
    <>
      {emitSchema && (
        <JsonLd
          id="schema-master"
          data={[
            masterSchema(result),
            breadcrumbSchema([
              { name: 'Главная', url: '/' },
              { name: 'Мастера', url: '/masters' },
              { name: result.displayName, url: `/m/${slug}` },
            ]),
          ]}
        />
      )}
      <MasterProfileClient initialMaster={result} slug={slug} initialServiceId={serviceIdParam} />
    </>
  )
}
