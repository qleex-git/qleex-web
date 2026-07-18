'use client'

import { useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { backButton } from '@telegram-apps/sdk'
import { useTMA } from './useTelegramApp'

// Both the host-rewritten short form (/dashboard on master.qleex.com) and the
// internal Next path (/master, /master/dashboard) — usePathname() may report
// either depending on how the TMA reached this layout.
const ROOT_PATHS = ['/masters', '/dashboard', '/master/dashboard', '/master', '/']

export function useTMABackButton() {
  const { isTMA } = useTMA()
  const pathname = usePathname()
  const router = useRouter()

  useEffect(() => {
    if (!isTMA) return
    if (!backButton.mount.isAvailable()) return

    backButton.mount()
    const isRoot = ROOT_PATHS.includes(pathname)

    if (isRoot) {
      if (backButton.hide.isAvailable()) backButton.hide()
    } else {
      if (backButton.show.isAvailable()) backButton.show()
    }

    const handler = () => router.back()
    if (backButton.onClick.isAvailable()) backButton.onClick(handler)

    return () => {
      if (backButton.offClick.isAvailable()) backButton.offClick(handler)
      backButton.unmount()
    }
  }, [isTMA, pathname, router])
}
