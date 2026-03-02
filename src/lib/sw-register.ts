export function registerServiceWorker() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return
  if (process.env.NODE_ENV === 'development') return
  if (location.protocol !== 'https:' && location.hostname !== 'localhost') return

  window.addEventListener('load', async () => {
    try {
      const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' })

      // Check for already-waiting SW (could appear before updatefound fires)
      if (registration.waiting && navigator.serviceWorker.controller) {
        window.dispatchEvent(new CustomEvent('sw-update-available'))
      }

      // Detect new waiting SW
      registration.addEventListener('updatefound', () => {
        const newWorker = registration.installing
        if (!newWorker) return
        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            window.dispatchEvent(new CustomEvent('sw-update-available'))
          }
        })
      })

      // Check for updates on tab focus
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') registration.update()
      })
    } catch (e) {
      console.error('SW registration failed:', e)
    }
  })
}

/** Tell waiting SW to activate. controllerchange listener — module-level, once. */
let controllerChangeListenerAdded = false

export function activateWaitingSW() {
  navigator.serviceWorker.ready.then((reg) => {
    reg.waiting?.postMessage({ type: 'SKIP_WAITING' })
  })
  if (!controllerChangeListenerAdded) {
    controllerChangeListenerAdded = true
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      window.location.reload()
    })
  }
}
