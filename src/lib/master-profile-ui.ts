'use client'

import { useEffect, useState } from 'react'

/** Moderation-status → badge classes. Single source for the user-detail master views. */
export { MASTER_MODERATION_COLORS as MOD_STATUS_COLORS } from './masterModerationMeta'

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
