import type { Metadata } from 'next'
import type { ReactNode } from 'react'

// noindex: authenticated passkey enrollment/management, never a content page.
export const metadata: Metadata = {
  title: 'Passkey — Qleex',
  robots: { index: false, follow: false },
}

export default function MfaSetupLayout({ children }: { children: ReactNode }) {
  return <>{children}</>
}
