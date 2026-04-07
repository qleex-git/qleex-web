'use client'

import { usePathname } from 'next/navigation'
import { useHostContext } from '@/hooks/useHostContext'
import { useTMA } from '@/hooks/useTelegramApp'
import { DEV_INTERNAL_PREFIXES } from '@/lib/urls'
import { matchesPrefix } from '@/lib/routes'

export function DevChromeGate({ children }: { children: React.ReactNode }) {
  const ctx = useHostContext()
  const pathname = usePathname()
  const { isTMA } = useTMA()

  // Hide chrome in Telegram Mini App
  if (isTMA) return null

  // Always hide on /auth (auth page has its own UI)
  if (pathname.startsWith('/auth')) return null

  // Hide on home page (has its own TopBar)
  if (pathname === '/') return null

  // Dev: hide on internal paths that have their own chrome
  if (ctx === 'dev') {
    if (DEV_INTERNAL_PREFIXES.some(p => matchesPrefix(pathname, p))) return null
  }

  return <>{children}</>
}
