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

export function useSeenIds(scope: string) {
  const ref = useRef<Set<string>>(getOrCreate(scope))

  useEffect(() => {
    ref.current = getOrCreate(scope)
  }, [scope])

  const isSeen = useCallback((id: string) => ref.current.has(id), [])
  const markSeen = useCallback((id: string) => { ref.current.add(id) }, [])

  return { isSeen, markSeen }
}
