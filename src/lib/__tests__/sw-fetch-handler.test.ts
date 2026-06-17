import { describe, it, expect, vi, beforeEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

// Loads the real public/sw.js in a controlled SW-like scope and exercises its
// `fetch` handler. Guards the regression where every Next.js optimized image
// (all served from /_next/image, differing only by ?url=&w=&q=) collapsed into
// a single cache entry because the key dropped the query string — which served
// e.g. a master's avatar in place of a portfolio photo.

const SW_PATH = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../public/sw.js',
)

interface SwHarness {
  fetchListener: (event: unknown) => void
  putKeys: unknown[]
  imagesCacheName: string
}

function loadServiceWorker(): SwHarness {
  const code = readFileSync(SW_PATH, 'utf8')
  const listeners: Record<string, (event: unknown) => void> = {}
  const putKeys: unknown[] = []
  let imagesCacheName = ''

  const imagesCache = {
    put: vi.fn(async (key: unknown) => {
      putKeys.push(key)
    }),
    keys: vi.fn(async () => [] as unknown[]),
    delete: vi.fn(async () => undefined),
    addAll: vi.fn(async () => undefined),
  }
  const caches = {
    open: vi.fn(async (name: string) => {
      imagesCacheName = name
      return imagesCache
    }),
    match: vi.fn(async () => undefined), // cold cache → forces fetch + put
    keys: vi.fn(async () => [] as string[]),
    delete: vi.fn(async () => undefined),
  }
  const fetchMock = vi.fn(async () => ({
    ok: true,
    clone: () => ({ body: 'bytes' }),
  }))
  const self = {
    addEventListener: (type: string, cb: (event: unknown) => void) => {
      listeners[type] = cb
    },
    location: { origin: 'https://qleex.com' },
  }

  // sw.js references self/caches/fetch as globals — inject them as params.
  const run = new Function('self', 'caches', 'fetch', 'URL', code)
  run(self, caches, fetchMock, URL)

  return { fetchListener: listeners.fetch!, putKeys, get imagesCacheName() { return imagesCacheName } }
}

function imageRequest(url: string) {
  let responded: Promise<unknown> | undefined
  const event = {
    request: { url, method: 'GET', mode: 'no-cors', destination: 'image' },
    respondWith: (p: Promise<unknown>) => {
      responded = p
    },
    get responded() {
      return responded
    },
  }
  return event
}

describe('sw.js fetch handler — image cache key', () => {
  beforeEach(() => vi.clearAllMocks())

  it('caches two distinct /_next/image requests under distinct, query-bearing keys', async () => {
    const sw = loadServiceWorker()
    expect(sw.fetchListener).toBeTypeOf('function')

    const avatar = imageRequest(
      'https://qleex.com/_next/image?url=%2Favatar.jpg&w=44&q=75',
    )
    const portfolio = imageRequest(
      'https://qleex.com/_next/image?url=%2Fportfolio-1.jpg&w=640&q=75',
    )

    sw.fetchListener(avatar)
    sw.fetchListener(portfolio)
    await avatar.responded
    await portfolio.responded
    await vi.waitFor(() => expect(sw.putKeys.length).toBe(2))

    const keyUrls = sw.putKeys.map((k) => (k as { url: string }).url)
    // Distinct entries — the avatar must NOT overwrite the portfolio slot.
    expect(new Set(keyUrls).size).toBe(2)
    // The query string (which IS the image identity for /_next/image) survives.
    expect(keyUrls.some((u) => u.includes('avatar.jpg'))).toBe(true)
    expect(keyUrls.some((u) => u.includes('portfolio-1.jpg'))).toBe(true)
  })

  it('does not handle non-GET or API requests (delegated to network)', async () => {
    const sw = loadServiceWorker()
    const api = {
      request: { url: 'https://qleex.com/api/v1/masters', method: 'GET', mode: 'cors', destination: '' },
      _responded: false,
      respondWith() {
        this._responded = true
      },
    }
    sw.fetchListener(api)
    expect(api._responded).toBe(false)
  })
})
