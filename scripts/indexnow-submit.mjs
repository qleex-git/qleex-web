#!/usr/bin/env node
// IndexNow submitter — actively notifies Yandex (and other IndexNow engines:
// Bing, Seznam, Naver) about our public URLs so they crawl/refresh promptly.
// Google does NOT use IndexNow — for Google use Search Console "Request indexing".
//
// Why this exists: a brand-new domain with no inbound links is undiscoverable —
// crawlers find sites via links, and we have none. This pushes the URL list
// straight to the engine instead of waiting to be found. Runs automatically at
// the end of each prod deploy (see .github/workflows/deploy-frontend.yml).
//
// Usage:
//   node scripts/indexnow-submit.mjs                 # submit every URL in the live sitemap
//   node scripts/indexnow-submit.mjs https://qleex.com/ https://qleex.com/masters
//
// Env overrides (all optional):
//   INDEXNOW_HOST     default qleex.com
//   INDEXNOW_KEY      default 3b6d6b78e2e65171506aedf36f471966
//   INDEXNOW_ORIGIN   default https://qleex.com   (where the key file + sitemap live)

const HOST = process.env.INDEXNOW_HOST || 'qleex.com'
const KEY = process.env.INDEXNOW_KEY || '3b6d6b78e2e65171506aedf36f471966'
const ORIGIN = process.env.INDEXNOW_ORIGIN || `https://${HOST}`
const KEY_LOCATION = `${ORIGIN}/${KEY}.txt`
// Yandex's IndexNow endpoint. All IndexNow engines share submissions, so a
// single POST here also reaches Bing/Seznam/Naver.
const ENDPOINT = 'https://yandex.com/indexnow'
const CHUNK = 10000 // IndexNow caps urlList at 10k per request
const UA = 'qleex-indexnow/1.0'
const REQUEST_TIMEOUT_MS = 20000
const MAX_RETRIES = 3

/** fetch with an AbortController timeout so a hung engine never wedges CI. */
async function fetchT(url, init = {}) {
  const ac = new AbortController()
  const t = setTimeout(() => ac.abort(), REQUEST_TIMEOUT_MS)
  try {
    return await fetch(url, { ...init, signal: ac.signal })
  } finally {
    clearTimeout(t)
  }
}

const LOC_RE = /<loc>\s*([^<\s]+)\s*<\/loc>/g

/**
 * Resolve a sitemap URL to a flat URL list. Transparently follows a
 * <sitemapindex> one level down (future-proofs for the Phase-2 split at the
 * 50k-URL limit — see sitemap.ts) so the submitter keeps working unchanged.
 */
async function fetchSitemapUrls(sitemapUrl = `${ORIGIN}/sitemap.xml`) {
  const res = await fetchT(sitemapUrl, { headers: { 'User-Agent': UA } })
  if (!res.ok) throw new Error(`sitemap fetch failed: ${res.status} ${res.statusText} (${sitemapUrl})`)
  const xml = await res.text()
  const locs = [...xml.matchAll(LOC_RE)].map((m) => m[1])

  if (/<sitemapindex[\s>]/.test(xml)) {
    const nested = await Promise.all(locs.map((child) => fetchSitemapUrls(child).catch(() => [])))
    return [...new Set(nested.flat())]
  }
  return [...new Set(locs)]
}

async function submit(urlList) {
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    const res = await fetchT(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'User-Agent': UA },
      body: JSON.stringify({ host: HOST, key: KEY, keyLocation: KEY_LOCATION, urlList }),
    })
    const body = await res.text().catch(() => '')
    // 200 accepted, 202 accepted+async key validation. 429 = back off and retry.
    if (res.status === 429 && attempt < MAX_RETRIES) {
      const wait = 2000 * attempt
      console.warn(`  HTTP 429 — backing off ${wait}ms (attempt ${attempt}/${MAX_RETRIES})`)
      await new Promise((r) => setTimeout(r, wait))
      continue
    }
    return { status: res.status, body }
  }
  return { status: 429, body: 'retries exhausted' }
}

async function main() {
  const cliUrls = process.argv.slice(2).filter((a) => a.startsWith('http'))
  const urls = cliUrls.length ? cliUrls : await fetchSitemapUrls()
  if (!urls.length) {
    console.error('No URLs to submit.')
    process.exit(1)
  }
  console.log(`Submitting ${urls.length} URL(s) to IndexNow via ${ENDPOINT}`)
  console.log(`  host=${HOST} keyLocation=${KEY_LOCATION}`)

  for (let i = 0; i < urls.length; i += CHUNK) {
    const batch = urls.slice(i, i + CHUNK)
    const { status, body } = await submit(batch)
    const ok = status === 200 || status === 202
    console.log(`  batch ${i / CHUNK + 1}: ${batch.length} urls -> HTTP ${status}${body ? ` ${body}` : ''}`)
    if (!ok) {
      console.error('  ⚠️  non-success — key file must be live at keyLocation and URLs must match host.')
      process.exit(2)
    }
  }
  console.log('Done. (Engines may still take time; submission ≠ guaranteed indexing.)')
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
