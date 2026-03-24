'use client'

import { useEffect, useRef } from 'react'
import { useAuthStore } from '@/stores/auth'
import { useConsentStore } from '@/stores/consent'
import { syncConsentFromBackend } from '@/lib/consent-sync'

/**
 * Single owner of all background consent reconciliation.
 * Handles: mount sync, auth-change sync, visibility regain reconcile.
 * Does NOT own state mutations — delegates to store via sync module.
 */
export function ConsentProvider({ children }: { children: React.ReactNode }) {
  const user = useAuthStore((s) => s.user)
  const hydrated = useAuthStore((s) => s.hydrated)
  const initialized = useRef(false)

  // Mount sync: once auth is hydrated, sync if authenticated
  useEffect(() => {
    if (!hydrated || initialized.current) return
    initialized.current = true
    if (user) doSync()
  }, [hydrated, user])

  // Auth change sync: login triggers reconcile
  const prevUser = useRef(user)
  useEffect(() => {
    if (prevUser.current === null && user !== null) {
      doSync()
    }
    prevUser.current = user
  }, [user])

  // Visibility regain: reconcile when tab becomes visible (authenticated only)
  useEffect(() => {
    const handler = () => {
      if (document.visibilityState === 'visible' && useAuthStore.getState().user) {
        doSync()
      }
    }
    document.addEventListener('visibilitychange', handler)
    return () => document.removeEventListener('visibilitychange', handler)
  }, [])

  return <>{children}</>
}

async function doSync() {
  const store = useConsentStore.getState()
  store.setSyncing(true)
  try {
    await syncConsentFromBackend()
  } catch {
    // Logged inside sync module
  } finally {
    useConsentStore.getState().setSyncing(false)
  }
}
