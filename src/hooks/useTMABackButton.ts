'use client'

import { useEffect, useRef } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { backButton } from '@telegram-apps/sdk'
import { useTMA } from './useTelegramApp'

// Both the host-rewritten short form (/dashboard on master.qleex.com) and the
// internal Next path (/master, /master/dashboard) — usePathname() may report
// either depending on how the TMA reached this layout.
const ROOT_PATHS = ['/masters', '/dashboard', '/master/dashboard', '/master', '/']

// Next App Router tracks a monotonic history index on window.history.state.
function historyIdx(): number {
  if (typeof window === 'undefined') return 0
  const idx = (window.history.state as { idx?: number } | null)?.idx
  return typeof idx === 'number' ? idx : 0
}

export function useTMABackButton() {
  const { isTMA } = useTMA()
  const pathname = usePathname()
  const router = useRouter()
  // History index the mini-app opened at. The Telegram back button must only offer an
  // in-app back when there's a page BELOW where we entered — a deep link straight to a
  // sub-page (startapp / a notification) has no in-app history, so router.back() would
  // pop out of the whole webview instead of navigating up.
  const entryIdxRef = useRef<number | null>(null)

  useEffect(() => {
    if (!isTMA) return
    if (!backButton.mount.isAvailable()) return

    backButton.mount()
    if (entryIdxRef.current === null) entryIdxRef.current = historyIdx()
    const hasInAppHistory = historyIdx() > (entryIdxRef.current ?? 0)
    const isRoot = ROOT_PATHS.includes(pathname)

    // Hide the back button on roots AND on deep-linked sub-pages with no in-app history:
    // the master bottom-nav still provides navigation there, and a back that dumps the user
    // out of the webview is worse than no back. Show + wire it only where router.back()
    // is guaranteed to land on an in-app page.
    if (isRoot || !hasInAppHistory) {
      if (backButton.hide.isAvailable()) backButton.hide()
    } else {
      if (backButton.show.isAvailable()) backButton.show()
    }

    const handler = () => {
      if (historyIdx() > (entryIdxRef.current ?? 0)) router.back()
    }
    if (backButton.onClick.isAvailable()) backButton.onClick(handler)

    return () => {
      if (backButton.offClick.isAvailable()) backButton.offClick(handler)
      backButton.unmount()
    }
  }, [isTMA, pathname, router])
}
