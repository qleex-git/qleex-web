'use client'

import { useState, useEffect, useRef } from 'react'
import { WifiOff, Wifi } from 'lucide-react'
import { useOnlineStatus } from '@/hooks/useOnlineStatus'
import { cn } from '@/lib/utils'
import { track } from '@/lib/analytics'

export function OfflineBanner() {
  const online = useOnlineStatus()
  const [showRestored, setShowRestored] = useState(false)
  const wasOfflineRef = useRef(false)
  const offlineSinceRef = useRef<number | null>(null)
  const trackedLostRef = useRef(false)

  useEffect(() => {
    if (!online) {
      wasOfflineRef.current = true
      offlineSinceRef.current = Date.now()
      if (!trackedLostRef.current) {
        trackedLostRef.current = true
        track('connection_lost')
      }
      return
    }

    if (!wasOfflineRef.current) return

    wasOfflineRef.current = false
    trackedLostRef.current = false
    const offlineDuration = offlineSinceRef.current
      ? Date.now() - offlineSinceRef.current
      : Infinity
    offlineSinceRef.current = null

    if (offlineDuration < 2000) return

    track('connection_restored')
    // Use setTimeout to avoid synchronous setState in effect body
    const show = setTimeout(() => setShowRestored(true), 0)
    const hide = setTimeout(() => setShowRestored(false), 3000)
    return () => { clearTimeout(show); clearTimeout(hide) }
  }, [online])

  if (online && !showRestored) return null

  return (
    <div
      data-testid="offline-banner"
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className={cn(
        'flex items-center justify-center gap-2 px-3 py-2 text-sm font-medium transition-colors duration-[--duration-micro]',
        online
          ? 'bg-green-500/10 text-green-700 dark:text-green-400'
          : 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
      )}
    >
      {online ? <Wifi size={16} /> : <WifiOff size={16} />}
      {online ? 'Подключение восстановлено' : 'Нет подключения к интернету'}
    </div>
  )
}
