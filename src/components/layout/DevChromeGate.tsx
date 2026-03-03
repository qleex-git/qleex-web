'use client'

import { usePathname } from 'next/navigation'
import { useHostContext } from '@/hooks/useHostContext'
import { DEV_INTERNAL_PREFIXES } from '@/lib/urls'
import { matchesPrefix } from '@/lib/routes'

export function DevChromeGate({ children }: { children: React.ReactNode }) {
  const ctx = useHostContext()
  const pathname = usePathname()

  // Always hide on /auth (auth page has its own UI)
  if (pathname.startsWith('/auth')) return null

  // Dev: hide on internal paths that have their own chrome
  if (ctx === 'dev') {
    if (DEV_INTERNAL_PREFIXES.some(p => matchesPrefix(pathname, p))) return null
  }

  return <>{children}</>
}
