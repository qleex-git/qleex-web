import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { track } from '@/lib/analytics'

function shouldCelebrate(userId: string | undefined, completeness: number | undefined): boolean {
  if (!userId || completeness == null || completeness < 100) return false
  // useMemo runs during SSR render in App Router client components — guard localStorage access.
  if (typeof window === 'undefined') return false
  const key = `onboarding:profile-complete:v1:${userId}`
  return !localStorage.getItem(key)
}

export function useOnboardingCelebration(userId: string | undefined, completeness: number | undefined) {
  const [dismissed, setDismissed] = useState(false)
  const trackedRef = useRef(false)
  const markedRef = useRef(false)

  const visible = useMemo(
    () => !dismissed && shouldCelebrate(userId, completeness),
    [userId, completeness, dismissed],
  )

  // Mark as celebrated in localStorage (side effect, no setState)
  useEffect(() => {
    if (visible && !markedRef.current && userId) {
      markedRef.current = true
      const key = `onboarding:profile-complete:v1:${userId}`
      localStorage.setItem(key, '1')
    }
  }, [visible, userId])

  useEffect(() => {
    if (visible && !trackedRef.current) {
      trackedRef.current = true
      track('onboarding_complete_shown', { source: 'dashboard' })
    }
  }, [visible])

  const dismiss = useCallback(() => {
    setDismissed(true)
    track('onboarding_complete_dismissed', { source: 'dashboard' })
  }, [])

  return { visible, dismiss }
}
