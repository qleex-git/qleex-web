import { useCallback, useEffect, useRef, useState } from 'react'
import { track } from '@/lib/analytics'

const STORAGE_PREFIX = 'fee-promo-celebration:v1:'

function shouldCelebrate(userId: string | undefined, feePromotionEndsAt: string | null | undefined): boolean {
  // Only show while a future deadline exists. Cleared / past promo → no celebration.
  if (!userId || !feePromotionEndsAt) return false
  if (typeof window === 'undefined') return false
  const expiresAt = Date.parse(feePromotionEndsAt)
  if (Number.isNaN(expiresAt) || expiresAt <= Date.now()) return false
  return !localStorage.getItem(STORAGE_PREFIX + userId)
}

/**
 * Fires once per master, the first time we see them on the master dashboard
 * with an active promo window. Persists in localStorage so navigating away
 * and back doesn't replay the celebration. Tied to userId — a different
 * master signing in on the same browser gets their own one-time show.
 *
 * The visibility decision is taken **once on mount** and then only flips false
 * when the master dismisses. This deliberately ignores re-renders triggered by
 * sibling hooks (e.g. useFeeStatus resolving): otherwise the localStorage
 * write inside the mount effect would cause a *later* render to recompute
 * `shouldCelebrate` → false → modal vanishes mid-read. The dashboard relies
 * on this stability to defer the persistent banner without flashing.
 */
export function useFeePromoCelebration(
  userId: string | undefined,
  feePromotionEndsAt: string | null | undefined,
) {
  // Lazy initial: snapshot the celebrate-or-not decision at mount time. Re-renders
  // never recompute this; only the explicit dismiss() flips it false.
  const [visible, setVisible] = useState<boolean>(() => shouldCelebrate(userId, feePromotionEndsAt))
  const markedRef = useRef(false)
  const trackedRef = useRef(false)

  useEffect(() => {
    if (visible && !markedRef.current && userId) {
      markedRef.current = true
      localStorage.setItem(STORAGE_PREFIX + userId, '1')
    }
  }, [visible, userId])

  useEffect(() => {
    if (visible && !trackedRef.current) {
      trackedRef.current = true
      track('fee_promo_celebration_shown', { source: 'dashboard' })
    }
  }, [visible])

  const dismiss = useCallback(() => {
    setVisible(false)
    track('fee_promo_celebration_dismissed', { source: 'dashboard' })
  }, [])

  return { visible, dismiss }
}
