import type { MetadataRoute } from 'next'

const CLIENT_BASE = 'https://qleex.com'

/** Stable date — update manually when page content changes significantly */
const LAST_UPDATED = new Date('2026-03-04')

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: CLIENT_BASE,
      lastModified: LAST_UPDATED,
      changeFrequency: 'weekly',
      priority: 1,
    },
    {
      url: `${CLIENT_BASE}/masters`,
      lastModified: LAST_UPDATED,
      changeFrequency: 'daily',
      priority: 0.9,
    },
  ]
}
