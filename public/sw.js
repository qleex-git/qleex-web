// Qleex Service Worker v1
const STATIC_CACHE = 'qleex-static-v1'
// v2: prior v1 keyed image entries on origin+pathname only, which collapsed
// every Next.js optimized image (all served from /_next/image, distinguished
// solely by the ?url=&w=&q= query) into ONE entry — serving e.g. a master's
// avatar in place of a portfolio photo. Bump purges the poisoned v1 cache.
const IMAGES_CACHE = 'qleex-images-v2'
const PAGES_CACHE = 'qleex-pages-v1'
// Cached navigation HTML for offline revisits — kept separate from PAGES_CACHE
// (which holds the never-evicted offline placeholder + icons) so its LRU cap and
// the logout wipe can't touch the precache.
const NAV_CACHE = 'qleex-nav-v1'
const ALL_CACHES = [STATIC_CACHE, IMAGES_CACHE, PAGES_CACHE, NAV_CACHE]
const OFFLINE_URL = '/~offline'
const IMAGES_CACHE_LIMIT = 80
const NAV_CACHE_LIMIT = 30

// Precache: offline page + critical icons
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(PAGES_CACHE).then((cache) =>
      cache.addAll([OFFLINE_URL, '/icons/icon-192x192.png', '/icons/apple-touch-icon.png'])
    )
  )
  // No skipWaiting() — controlled rollout via message
})

// Activate: clean old caches + claim clients
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => !ALL_CACHES.includes(k)).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  )
})

// Controlled skipWaiting from client
self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting()
  // Wipe cached navigation HTML on logout so a shared device can't show the
  // previous user's pages offline (defence-in-depth: pages are shell-only, data
  // loads client-side, but this guarantees no personalised markup survives an
  // account switch).
  if (event.data?.type === 'CLEAR_NAV_CACHE') event.waitUntil(caches.delete(NAV_CACHE))
})

// Push notification received
self.addEventListener('push', (event) => {
  if (!event.data) return
  // A malformed / non-JSON payload MUST NOT throw before waitUntil: a push that
  // shows no notification trips the browser's silent-push penalty (Chrome force-
  // shows a generic "updated in background" toast and can revoke the subscription).
  // Fall back to a generic notification so we always call showNotification.
  let data
  try {
    data = event.data.json()
  } catch {
    data = {}
  }
  const tasks = [
    self.registration.showNotification(data.title || 'Qleex', {
      body: data.body || 'У вас новое уведомление',
      icon: data.icon || '/icons/icon-192x192.png',
      // `badge` here is the monochrome status-bar GLYPH, not the unread count.
      badge: data.badge || '/icons/badge-72x72.png',
      tag: data.tag,
      renotify: true,
      data: data.data || {},
    }),
  ]
  // Badging API — reflect the server-authoritative unread count on the app icon
  // even while the app is closed. `data.unread` is optional; when absent we set a
  // plain dot, which the app replaces with the exact count on next open.
  if (self.navigator && 'setAppBadge' in self.navigator) {
    const unread = data.unread
    const badgeOp = typeof unread === 'number'
      ? (unread > 0 ? self.navigator.setAppBadge(unread) : self.navigator.clearAppBadge())
      : self.navigator.setAppBadge()
    // A badge failure must never reject the notification's waitUntil.
    tasks.push(badgeOp.catch(() => {}))
  }
  event.waitUntil(Promise.all(tasks))
})

function safeNotificationUrl(raw) {
  if (typeof raw !== 'string') return '/'
  if (raw.startsWith('/') && !raw.startsWith('//')) return raw
  try {
    const parsed = new URL(raw)
    if (parsed.origin === self.location.origin) return raw
  } catch { /* ignore */ }
  return '/'
}

// Notification click: navigate via canonical metadata
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = safeNotificationUrl(event.notification.data?.url)
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      .then((clients) => {
        for (const client of clients) {
          if (client.url.includes(self.location.origin) && 'focus' in client) {
            client.navigate(url)
            return client.focus()
          }
        }
        return self.clients.openWindow(url)
      })
  )
})

// Fetch strategies
self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)

  // API calls — network-only (no caching)
  if (url.pathname.startsWith('/api/')) return

  // Navigation — network-first; cache successful same-origin HTML so a hard
  // reload / cold app open works offline; fall back to the cached page, then the
  // offline placeholder. Redirected responses (e.g. auth bounce) are NOT cached
  // so a protected URL never persists the login page under its own key.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok && res.type === 'basic' && !res.redirected) {
            const clone = res.clone()
            caches.open(NAV_CACHE).then(async (cache) => {
              await cache.put(request, clone)
              const keys = await cache.keys()
              if (keys.length > NAV_CACHE_LIMIT) {
                for (let i = 0; i < keys.length - NAV_CACHE_LIMIT; i++) {
                  await cache.delete(keys[i])
                }
              }
            })
          }
          return res
        })
        .catch(() =>
          // One entry per URL, so ignoreVary is safe and avoids Next's
          // RSC/router Vary headers causing a false cache miss offline.
          caches.match(request, { ignoreVary: true }).then((cached) => cached || caches.match(OFFLINE_URL))
        )
    )
    return
  }

  // Static assets — cache-first (immutable hashed filenames)
  if (
    url.pathname.startsWith('/_next/static/') ||
    url.pathname.startsWith('/icons/') ||
    url.pathname.endsWith('.woff2') ||
    url.pathname.endsWith('.woff')
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached
        return fetch(request).then((res) => {
          if (res.ok) {
            const clone = res.clone()
            caches.open(STATIC_CACHE).then((cache) => cache.put(request, clone))
          }
          return res
        })
      })
    )
    return
  }

  // Images — stale-while-revalidate + LRU cap.
  // Key on the FULL request (URL incl. query). Next.js serves every optimized
  // image from the same /_next/image pathname, differing only by the
  // ?url=&w=&q= query — so the cache key MUST retain the query or all images
  // collapse into one entry. Using `request` itself also keeps the Accept
  // header aligned for Vary so the put/match round-trip stays symmetric.
  if (request.destination === 'image') {
    const cacheKey = request
    event.respondWith(
      caches.match(cacheKey).then((cached) => {
        const fetchPromise = fetch(request).then((res) => {
          if (res.ok) {
            const clone = res.clone()
            caches.open(IMAGES_CACHE).then(async (cache) => {
              await cache.put(cacheKey, clone)
              const keys = await cache.keys()
              if (keys.length > IMAGES_CACHE_LIMIT) {
                for (let i = 0; i < keys.length - IMAGES_CACHE_LIMIT; i++) {
                  await cache.delete(keys[i])
                }
              }
            })
          }
          return res
        }).catch(() => cached)
        return cached || fetchPromise
      })
    )
    return
  }
})
