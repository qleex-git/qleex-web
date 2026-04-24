import type { MetadataRoute } from 'next'
import { headers } from 'next/headers'
import { getHostContext, isStagingHost } from '@/lib/urls'

const CLIENT_BASE = 'https://qleex.com'

export default async function robots(): Promise<MetadataRoute.Robots> {
  const h = await headers()

  // Staging takes precedence over any per-ctx rule — disallow on every staging
  // subdomain (client, master, admin, ...) to prevent accidental SERP exposure
  // of pre-prod content.
  if (isStagingHost(h.get('host'))) {
    return {
      rules: { userAgent: '*', disallow: '/' },
    }
  }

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
