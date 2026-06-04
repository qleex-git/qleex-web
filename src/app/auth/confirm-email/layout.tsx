import type { Metadata } from 'next'
import type { ReactNode } from 'react'

// Referrer-Policy: no-referrer — the confirm token rides in the URL fragment
// (#token=), which is never sent to the server; we also suppress Referer so no
// third-party asset on this page can receive the URL. noindex: one-time callback.
export const metadata: Metadata = {
  title: 'Подтверждение почты — Qleex',
  referrer: 'no-referrer',
  robots: { index: false, follow: false },
}

export default function ConfirmEmailLayout({ children }: { children: ReactNode }) {
  return <>{children}</>
}
