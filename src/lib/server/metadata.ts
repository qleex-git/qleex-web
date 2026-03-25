import 'server-only'

import type { Metadata } from 'next'
import type { MasterProfile } from '@/types/api'

/**
 * Generate metadata for a master profile page.
 * Canonical URL strategy:
 * - Masters with vanity slug → canonical = /m/{slug}
 * - Masters without slug → self-canonical (/masters/{id})
 */
export function masterMetadata(master: MasterProfile, pageUrl: string): Metadata {
  const topServices = master.services
    ?.filter((s: { active?: boolean }) => s.active !== false)
    ?.slice(0, 3)
    ?.map((s: { title: string }) => s.title)
    ?.join(', ')

  const description = master.bio
    || (topServices ? `${topServices} в ${master.city}` : `Мастер красоты в ${master.city}`)

  const canonical = master.slug
    ? `https://qleex.com/m/${master.slug}`
    : `https://qleex.com${pageUrl}`

  return {
    title: `${master.displayName} — Qleex`,
    description,
    alternates: { canonical },
    openGraph: {
      title: `${master.displayName} — Qleex`,
      description,
      type: 'profile',
      url: canonical,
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

export function salonMetadata(salon: { name: string; description?: string | null; city?: string | null }): Metadata {
  const description = salon.description || `Салон красоты ${salon.name}${salon.city ? ` в ${salon.city}` : ''}`
  return {
    title: `${salon.name} — Qleex`,
    description,
    openGraph: { title: `${salon.name} — Qleex`, description, siteName: 'Qleex' },
  }
}
