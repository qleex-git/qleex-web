import type { Metadata } from 'next'
import type { ReactNode } from 'react'

// noindex: authenticated forced-password-change step, never a content page.
export const metadata: Metadata = {
  title: 'Смена пароля — Qleex',
  robots: { index: false, follow: false },
}

export default function ChangePasswordLayout({ children }: { children: ReactNode }) {
  return <>{children}</>
}
