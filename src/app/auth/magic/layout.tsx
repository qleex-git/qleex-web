import type { Metadata } from 'next'
import type { ReactNode } from 'react'

// Referrer-Policy: no-referrer — the magic-link token rides in the URL fragment
// (#token=), which is never sent to the server, but we additionally suppress the
// Referer header so no third-party asset on this page can ever receive the URL.
// noindex: this is a one-time auth callback, never a content page.
export const metadata: Metadata = {
  title: 'Вход по ссылке — Qleex',
  referrer: 'no-referrer',
  robots: { index: false, follow: false },
}

export default function MagicLinkLayout({ children }: { children: ReactNode }) {
  return <>{children}</>
}
