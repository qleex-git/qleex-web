import { useSyncExternalStore } from 'react'

export interface ConnectionInfo {
  effectiveType: '4g' | '3g' | '2g' | 'slow-2g'
  saveData: boolean
  slow: boolean
}

const SLOW_TYPES = new Set(['2g', 'slow-2g'])

const FALLBACK: ConnectionInfo = { effectiveType: '4g', saveData: false, slow: false }

function getConnection(): NetworkInformation | undefined {
  if (typeof navigator === 'undefined') return undefined
  return (navigator as NavigatorWithConnection).connection
}

function subscribe(callback: () => void) {
  const conn = getConnection()
  if (!conn) return () => {}
  conn.addEventListener('change', callback)
  return () => conn.removeEventListener('change', callback)
}

// Cache the last snapshot to avoid creating a new object on every call
// (useSyncExternalStore uses Object.is for comparison)
let cachedSnapshot: ConnectionInfo = FALLBACK

function getSnapshot(): ConnectionInfo {
  const conn = getConnection()
  if (!conn) return FALLBACK
  const effectiveType = (conn.effectiveType ?? '4g') as ConnectionInfo['effectiveType']
  const saveData = conn.saveData ?? false
  const slow = SLOW_TYPES.has(effectiveType) || saveData
  if (
    cachedSnapshot.effectiveType === effectiveType &&
    cachedSnapshot.saveData === saveData &&
    cachedSnapshot.slow === slow
  ) {
    return cachedSnapshot
  }
  cachedSnapshot = { effectiveType, saveData, slow }
  return cachedSnapshot
}

function getServerSnapshot(): ConnectionInfo {
  return FALLBACK
}

export function useConnection(): ConnectionInfo {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}

interface NetworkInformation extends EventTarget {
  effectiveType?: string
  saveData?: boolean
}

interface NavigatorWithConnection extends Navigator {
  connection?: NetworkInformation
}
