// Qleex Service Worker v1
const STATIC_CACHE = 'qleex-static-v1'
const IMAGES_CACHE = 'qleex-images-v1'
const PAGES_CACHE = 'qleex-pages-v1'
const ALL_CACHES = [STATIC_CACHE, IMAGES_CACHE, PAGES_CACHE]
const OFFLINE_URL = '/~offline'
const IMAGES_CACHE_LIMIT = 80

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
})

// Push notification received
self.addEventListener('push', (event) => {
  if (!event.data) return
  const data = event.data.json()
  event.waitUntil(self.registration.showNotification(data.title, {
    body: data.body,
    icon: data.icon || '/icons/icon-192x192.png',
    badge: data.badge || '/icons/badge-72x72.png',
    tag: data.tag,
    renotify: true,
    data: data.data || {},
  }))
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

  // Navigation — network-first, fallback to offline page
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => caches.match(OFFLINE_URL))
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

  // Images — stale-while-revalidate + LRU cap
  if (request.destination === 'image') {
    const cacheKey = new Request(url.origin + url.pathname)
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
