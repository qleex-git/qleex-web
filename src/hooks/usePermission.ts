'use client'

import { useEffect, useState } from 'react'

export type BrowserPermission = 'geolocation' | 'notifications' | 'camera' | 'microphone'
export type PermissionUXState = 'unknown' | 'prompt' | 'granted' | 'denied' | 'unsupported'

interface UsePermissionReturn {
  state: PermissionUXState
  isGranted: boolean
  isDenied: boolean
  canRequest: boolean
  isSupported: boolean
}

/**
 * Unified browser permission state hook.
 * Browser is source of truth — no localStorage persistence.
 * Uses navigator.permissions.query() with live onchange listener.
 */
export function usePermission(name: BrowserPermission): UsePermissionReturn {
  const [state, setState] = useState<PermissionUXState>('unknown')

  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.permissions) return

    let cancelled = false

    navigator.permissions
      .query({ name: name as PermissionName })
      .then((status) => {
        if (cancelled) return
        setState(status.state as PermissionUXState)

        status.onchange = () => {
          if (!cancelled) {
            setState(status.state as PermissionUXState)
          }
        }
      })
      .catch(() => {
        // Permission name not supported by this browser
        if (!cancelled) setState('unsupported')
      })

    return () => {
      cancelled = true
    }
  }, [name])

  return {
    state,
    isGranted: state === 'granted',
    isDenied: state === 'denied',
    canRequest: state === 'prompt' || state === 'unknown',
    isSupported: state !== 'unsupported',
  }
}
