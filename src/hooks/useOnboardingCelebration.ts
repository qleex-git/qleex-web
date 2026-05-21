import { useState, useEffect, useRef, useCallback } from 'react'
import { track } from '@/lib/analytics'

function shouldCelebrate(userId: string | undefined, completeness: number | undefined): boolean {
  if (!userId || completeness == null || completeness < 100) return false
  // useEffect-only path now — see hook body for the SSR-safety rationale.
  // localStorage is guaranteed defined when this function is reached.
  const key = `onboarding:profile-complete:v1:${userId}`
  return !localStorage.getItem(key)
}

export function useOnboardingCelebration(userId: string | undefined, completeness: number | undefined) {
  const [dismissed, setDismissed] = useState(false)
  const trackedRef = useRef(false)
  const markedRef = useRef(false)

  // F16 — `shouldCelebrate` ran inside a `useMemo` previously; on the
  // server it returned false (no localStorage) and on the client it
  // could return true → render output flipped at hydration, triggering
  // a hydration warning + a visible "modal pop-in" flash. Now `visible`
  // is `false` for the first render (matches server output exactly) and
  // is computed in a post-mount effect — the celebration banner appears
  // one frame later but with zero hydration cost.
  const [clientVisible, setClientVisible] = useState(false)
  // F16 — setState-in-effect is the whole point of this hook: we deliberately
  // flip from SSR-safe false to the localStorage-derived value after mount so
  // the server and the first client render emit identical markup. Same
  // pattern as useToday.ts in this repo. The lint rule's general guidance is
  // sound but doesn't apply here.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (dismissed) {
      setClientVisible(false)
      return
    }
    setClientVisible(shouldCelebrate(userId, completeness))
  }, [userId, completeness, dismissed])
  /* eslint-enable react-hooks/set-state-in-effect */
  const visible = clientVisible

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
