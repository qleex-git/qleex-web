import { useEffect, useRef, useCallback } from 'react'

const store = new Map<string, Set<string>>()

function getOrCreate(scope: string): Set<string> {
  let set = store.get(scope)
  if (!set) {
    set = new Set<string>()
    store.set(scope, set)
  }
  return set
}

/**
 * Clears all "seen" sets across all scopes.
 *
 * Why module-level: the store survives across logouts because it lives outside React.
 * Without an explicit clear, a new account signing in inherits the previous user's
 * "seen masters / cards / etc." state and mistakenly skips entry animations.
 * Called from auth.logout() so every consumer is reset in one shot.
 */
export function clearAllSeenIds(): void {
  store.clear()
}

export function useSeenIds(scope: string) {
  const ref = useRef<Set<string>>(getOrCreate(scope))

  useEffect(() => {
    ref.current = getOrCreate(scope)
  }, [scope])

  const isSeen = useCallback((id: string) => ref.current.has(id), [])
  const markSeen = useCallback((id: string) => { ref.current.add(id) }, [])

  return { isSeen, markSeen }
}
