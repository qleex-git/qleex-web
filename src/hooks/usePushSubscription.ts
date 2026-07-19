import { useState, useEffect, useCallback, useRef } from 'react'
import { pushApi } from '@/lib/api'

type Permission = NotificationPermission | 'unsupported'

// Persisted opt-in. We silently re-subscribe on app open only for browsers the
// user actually enabled — never ones where they explicitly turned notifications
// off. Permission stays "granted" after an unsubscribe, so it can't be the intent
// signal; without this flag the re-subscribe would undo every manual opt-out.
const OPT_IN_KEY = 'qleex.push.optedIn'
function setOptIn(on: boolean) {
  try {
    localStorage.setItem(OPT_IN_KEY, on ? '1' : '0')
  } catch {
    /* storage unavailable (private mode / disabled) — re-subscribe just won't fire */
  }
}
function hasOptedIn(): boolean {
  try {
    return localStorage.getItem(OPT_IN_KEY) === '1'
  } catch {
    return false
  }
}

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = atob(base64)
  const outputArray = new Uint8Array(rawData.length)
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray
}

/**
 * Fetch the VAPID key, subscribe the browser, and register the subscription with
 * the backend. Assumes notification permission is already granted. Returns true
 * on success. Shared by the explicit opt-in and the silent re-subscribe on app
 * open (iOS drops push subscriptions between sessions).
 */
async function establishSubscription(reg: ServiceWorkerRegistration): Promise<boolean> {
  const { data: vapidRes } = await pushApi.vapidKey()
  if (!vapidRes.data?.publicKey) return false
  const sub = await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(vapidRes.data.publicKey),
  })
  const json = sub.toJSON()
  await pushApi.register({
    endpoint: sub.endpoint,
    keys: json.keys ? { p256dh: json.keys.p256dh!, auth: json.keys.auth! } : undefined,
  })
  return true
}

/**
 * Tear down this device's push subscription on logout so a DIFFERENT account
 * signing in on the same browser can't inherit the previous user's subscription
 * (browser subscriptions + notification permission are origin/device-scoped, not
 * session-scoped). Best-effort: unregister from the backend (may 401 if the token
 * is already gone — the endpoint then 410s on the next send and gets pruned),
 * unsubscribe the browser, and clear the previous user's app-icon badge. The
 * `qleex.push.optedIn` flag is cleared by clearUserScopedClientState's legacy-key
 * sweep, so no silent re-subscribe fires for the next account.
 */
export async function resetPushSubscriptionOnLogout(): Promise<void> {
  try {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return
    const reg = await navigator.serviceWorker.getRegistration()
    const sub = await reg?.pushManager.getSubscription()
    if (sub) {
      await pushApi.unregister(sub.endpoint).catch(() => {})
      await sub.unsubscribe().catch(() => {})
    }
    if ('clearAppBadge' in navigator) {
      await (navigator as Navigator & { clearAppBadge: () => Promise<void> }).clearAppBadge().catch(() => {})
    }
  } catch {
    // Logout must never block on push teardown.
  }
}

export function usePushSubscription() {
  const [permission, setPermission] = useState<Permission>('default')
  const [isSubscribed, setIsSubscribed] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const isSupported = typeof window !== 'undefined' && 'PushManager' in window && 'serviceWorker' in navigator
  const reconciled = useRef(false)
  // F113: cancel-on-unmount guard so the async `reconcile()` chain does not
  // call `setIsSubscribed` after the component unmounts.
  const cancelled = useRef(false)

  // Check current state on mount
  useEffect(() => {
    if (!isSupported) {
      setPermission('unsupported')
      return
    }
    setPermission(Notification.permission)

    // Reconcile browser subscription with backend
    if (!reconciled.current) {
      reconciled.current = true
      // F113: explicit `void` — `reconcile` is fire-and-forget. The internal
      // try/catch swallows; we only need to ensure unmount race is safe.
      void reconcile()
    }
    return () => {
      cancelled.current = true
    }
  }, [isSupported])

  async function reconcile() {
    try {
      const reg = await navigator.serviceWorker.ready
      const sub = await reg.pushManager.getSubscription()
      if (cancelled.current) return

      if (Notification.permission === 'denied') {
        if (sub) {
          await sub.unsubscribe()
          if (cancelled.current) return
        }
        setIsSubscribed(false)
        return
      }
      // iOS discards push subscriptions between sessions. If permission was
      // already granted but there's no live subscription, silently re-establish
      // it on app open so delivery keeps working without re-prompting the user.
      if (Notification.permission === 'granted' && !sub && hasOptedIn()) {
        const ok = await establishSubscription(reg).catch(() => false)
        if (cancelled.current) return
        setIsSubscribed(ok)
        return
      }
      setIsSubscribed(sub !== null)
    } catch {
      // SW not available
    }
  }

  const subscribePush = useCallback(async () => {
    if (!isSupported) return
    setIsLoading(true)
    try {
      const perm = await Notification.requestPermission()
      setPermission(perm)
      if (perm !== 'granted') return

      const reg = await navigator.serviceWorker.ready
      const ok = await establishSubscription(reg)
      if (ok) setOptIn(true)
      setIsSubscribed(ok)
    } catch {
      // F125: swallow without `console.error` — push errors leak via Sentry
      // breadcrumbs (no `beforeSend` for breadcrumbs at the runtime level)
      // and the `PushSubscriptionChangeEvent`/`DOMException` payloads have
      // no actionable user-facing detail. Failure surfaces to caller via
      // unchanged `isSubscribed` state.
    } finally {
      setIsLoading(false)
    }
  }, [isSupported])

  const unsubscribePush = useCallback(async () => {
    if (!isSupported) return
    setIsLoading(true)
    try {
      const reg = await navigator.serviceWorker.ready
      const sub = await reg.pushManager.getSubscription()
      if (sub) {
        await pushApi.unregister(sub.endpoint)
        await sub.unsubscribe()
      }
      setOptIn(false)
      setIsSubscribed(false)
    } catch {
      // F125: swallow — unsubscribe is best-effort.
    } finally {
      setIsLoading(false)
    }
  }, [isSupported])

  return { permission, isSubscribed, isLoading, isSupported, subscribePush, unsubscribePush }
}
