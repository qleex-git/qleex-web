import type { MetadataRoute } from 'next'
import { headers } from 'next/headers'
import { getHostContext } from '@/lib/urls'

const CLIENT_BASE = 'https://qleex.com'

export default async function robots(): Promise<MetadataRoute.Robots> {
  const h = await headers()
  const ctx = getHostContext(h)

  // Non-client hosts: disallow everything
  if (ctx !== 'client' && ctx !== 'dev') {
    return {
      rules: { userAgent: '*', disallow: '/' },
    }
  }

  // Client host: allow + sitemap
  return {
    rules: { userAgent: '*', allow: '/' },
    sitemap: `${CLIENT_BASE}/sitemap.xml`,
  }
}
