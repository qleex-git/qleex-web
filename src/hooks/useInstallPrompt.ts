'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

function isStandalone() {
  if (typeof window === 'undefined') return false
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true
  )
}

function isMobile() {
  if (typeof navigator === 'undefined') return false
  return /Android|iP(hone|od|ad)|webOS|BlackBerry|Opera Mini|IEMobile/i.test(navigator.userAgent)
}

function isIosSafari() {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent
  return /iP(hone|od|ad)/.test(ua) && /WebKit/.test(ua) && !/(CriOS|FxiOS|OPiOS|EdgiOS)/.test(ua)
}

const DISMISS_KEY = 'qleex-install-dismissed'
const INSTALLED_KEY = 'qleex-installed'

function shouldShowIosHint() {
  if (typeof window === 'undefined') return false
  if (isStandalone() || localStorage.getItem(INSTALLED_KEY)) return false
  return isIosSafari() && !localStorage.getItem(DISMISS_KEY)
}

export function useInstallPrompt() {
  const deferredPrompt = useRef<BeforeInstallPromptEvent | null>(null)
  const [canInstall, setCanInstall] = useState(false)
  const [showIosHint, setShowIosHint] = useState(false)

  // Defer localStorage/navigator access to useEffect to avoid SSR hydration mismatch.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- client-only detection after mount
    setShowIosHint(shouldShowIosHint())
  }, [])

  useEffect(() => {
    // Already installed or standalone — hide permanently
    if (isStandalone() || localStorage.getItem(INSTALLED_KEY)) return

    // Desktop — don't show install banner
    if (!isMobile()) return

    // iOS Safari — hint computed in useState initializer, no event listeners needed
    if (isIosSafari()) return

    // Android/Chrome: beforeinstallprompt
    function handleBip(e: Event) {
      e.preventDefault()
      deferredPrompt.current = e as BeforeInstallPromptEvent
      // Respect session dismiss
      if (!sessionStorage.getItem(DISMISS_KEY)) {
        setCanInstall(true)
      }
    }

    function handleInstalled() {
      localStorage.setItem(INSTALLED_KEY, '1')
      setCanInstall(false)
      setShowIosHint(false)
      deferredPrompt.current = null
    }

    window.addEventListener('beforeinstallprompt', handleBip)
    window.addEventListener('appinstalled', handleInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBip)
      window.removeEventListener('appinstalled', handleInstalled)
    }
  }, [])

  const install = useCallback(async () => {
    if (!deferredPrompt.current) return
    const result = await deferredPrompt.current.prompt()
    if (result.outcome === 'accepted') {
      localStorage.setItem(INSTALLED_KEY, '1')
    }
    deferredPrompt.current = null
    setCanInstall(false)
  }, [])

  const dismiss = useCallback(() => {
    if (showIosHint) {
      // iOS: dismiss permanently
      localStorage.setItem(DISMISS_KEY, '1')
      setShowIosHint(false)
    } else {
      // Android: dismiss for session
      sessionStorage.setItem(DISMISS_KEY, '1')
      setCanInstall(false)
    }
  }, [showIosHint])

  return { canInstall, showIosHint, install, dismiss }
}
