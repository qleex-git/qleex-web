'use client'

import { useCallback, useEffect, useState } from 'react'
import { activateWaitingSW } from '@/lib/sw-register'

const DISMISS_KEY = 'qleex-update-dismissed'

export function useUpdatePrompt() {
  const [updateAvailable, setUpdateAvailable] = useState(false)

  useEffect(() => {
    if (sessionStorage.getItem(DISMISS_KEY)) return

    function handleUpdate() {
      setUpdateAvailable(true)
    }

    window.addEventListener('sw-update-available', handleUpdate)
    return () => window.removeEventListener('sw-update-available', handleUpdate)
  }, [])

  const update = useCallback(() => {
    activateWaitingSW()
  }, [])

  const dismiss = useCallback(() => {
    sessionStorage.setItem(DISMISS_KEY, '1')
    setUpdateAvailable(false)
  }, [])

  return { updateAvailable, update, dismiss }
}
