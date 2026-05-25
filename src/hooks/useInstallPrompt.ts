'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuthStore } from '@/stores/auth'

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

/**
 * iOS install-hint dismissal is intentionally **per-account on the same
 * device**, not server-side per-account. iPad / family-device sharing means
 * different accounts may want their own prompt; cross-device sync would be
 * over-aggressive for what is fundamentally a device-natural prompt
 * ("install on THIS browser"). The userId-scoped key survives logout — that
 * coexistence is the whole point of the suffix.
 *
 * The anon fallback (`...anon...`) covers the brief window after page load
 * before whoami resolves OR for genuinely-unauthenticated visitors.
 */
const INSTALLED_KEY = 'qleex-installed'  // device-bound, never user-scoped
const LEGACY_DISMISS_KEY = 'qleex-install-dismissed'  // wiped on logout, see client-state-cleanup
function dismissKeyFor(userId: string | undefined): string {
  return userId ? `qleex.installPrompt.${userId}.dismissedAt` : 'qleex.installPrompt.anon.dismissedAt'
}

function shouldShowIosHint(userId: string | undefined) {
  if (typeof window === 'undefined') return false
  if (isStandalone() || localStorage.getItem(INSTALLED_KEY)) return false
  if (!isIosSafari()) return false
  // Check both user-scoped key AND legacy key (one-time fallback during
  // migration window before the user logs out and legacy is wiped).
  return !localStorage.getItem(dismissKeyFor(userId)) && !localStorage.getItem(LEGACY_DISMISS_KEY)
}

export function useInstallPrompt() {
  const userId = useAuthStore((s) => s.user?.id)
  const deferredPrompt = useRef<BeforeInstallPromptEvent | null>(null)
  const [canInstall, setCanInstall] = useState(false)
  const [showIosHint, setShowIosHint] = useState(false)

  // Defer localStorage/navigator access to useEffect to avoid SSR hydration mismatch.
  useEffect(() => {
    setShowIosHint(shouldShowIosHint(userId))
  }, [userId])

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
      // Respect session dismiss (Android — sessionStorage is per-tab, not
      // user-scoped; that's correct semantics for "not now this session").
      if (!sessionStorage.getItem(LEGACY_DISMISS_KEY)) {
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
      // iOS: dismiss permanently FOR THIS USER on this device.
      localStorage.setItem(dismissKeyFor(userId), new Date().toISOString())
      setShowIosHint(false)
    } else {
      // Android: dismiss for session
      sessionStorage.setItem(LEGACY_DISMISS_KEY, '1')
      setCanInstall(false)
    }
  }, [showIosHint, userId])

  return { canInstall, showIosHint, install, dismiss }
}
