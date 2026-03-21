import { useState, useEffect, useCallback, useRef } from 'react'
import { pushApi } from '@/lib/api'

type Permission = NotificationPermission | 'unsupported'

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

export function usePushSubscription() {
  const [permission, setPermission] = useState<Permission>('default')
  const [isSubscribed, setIsSubscribed] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const isSupported = typeof window !== 'undefined' && 'PushManager' in window && 'serviceWorker' in navigator
  const reconciled = useRef(false)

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
      reconcile()
    }
  }, [isSupported])

  async function reconcile() {
    try {
      const reg = await navigator.serviceWorker.ready
      const sub = await reg.pushManager.getSubscription()
      setIsSubscribed(sub !== null)

      if (Notification.permission === 'denied') {
        if (sub) {
          await sub.unsubscribe()
          setIsSubscribed(false)
        }
      }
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

      const { data: vapidRes } = await pushApi.vapidKey()
      if (!vapidRes.data?.publicKey) return

      const reg = await navigator.serviceWorker.ready
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidRes.data.publicKey),
      })

      const json = sub.toJSON()
      await pushApi.register({
        endpoint: sub.endpoint,
        keys: json.keys ? { p256dh: json.keys.p256dh!, auth: json.keys.auth! } : undefined,
      })

      setIsSubscribed(true)
    } catch (err) {
      console.error('Push subscription failed:', err)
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
      setIsSubscribed(false)
    } catch (err) {
      console.error('Push unsubscription failed:', err)
    } finally {
      setIsLoading(false)
    }
  }, [isSupported])

  return { permission, isSubscribed, isLoading, isSupported, subscribePush, unsubscribePush }
}
