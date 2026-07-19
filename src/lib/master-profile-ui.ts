'use client'

import { useEffect, useState } from 'react'
import type { MasterModerationStatus } from '@/types/admin'

/** Moderation-status → badge classes. Single source for the user-detail master views. */
export const MOD_STATUS_COLORS: Record<MasterModerationStatus, string> = {
  DRAFT: 'bg-gray-100 text-gray-600',
  APPROVED: 'bg-green-100 text-green-700',
  PAUSED: 'bg-amber-100 text-amber-700',
  PENDING: 'bg-amber-100 text-amber-700',
  REJECTED: 'bg-red-100 text-red-700',
  BLOCKED: 'bg-red-100 text-red-800',
}

/**
 * The public master profile lives on the client origin (qleex.com); admin runs on
 * admin.qleex.com. Renders the relative path during SSR/first paint (matching the
 * server output to avoid a hydration mismatch), then upgrades to the absolute
 * cross-origin URL after mount.
 */
export function usePublicProfileHref(slug: string | null, id: string): string {
  const path = `/masters/${slug ?? id}`
  const [href, setHref] = useState(path)
  useEffect(() => {
    const host = window.location.host.replace(/^admin\./, '')
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHref(`${window.location.protocol}//${host}${path}`)
  }, [path])
  return href
}
