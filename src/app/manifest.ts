import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/qleex',
    name: 'Qleex — запись к мастеру',
    short_name: 'Qleex',
    description: 'Быстрая запись к бьюти-мастерам',
    lang: 'ru',
    dir: 'ltr',
    start_url: '/masters?source=pwa',
    scope: '/',
    display: 'standalone',
    display_override: ['standalone', 'minimal-ui'],
    orientation: 'portrait',
    theme_color: '#7C3AED',
    background_color: '#ffffff',
    categories: ['beauty', 'lifestyle'],
    icons: [
      { src: '/icons/icon-192x192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512x512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Мастера', url: '/masters?source=pwa-shortcut', icons: [{ src: '/icons/icon-192x192.png', sizes: '192x192' }] },
      { name: 'Мои записи', url: '/bookings?source=pwa-shortcut', icons: [{ src: '/icons/icon-192x192.png', sizes: '192x192' }] },
    ],
  }
}
