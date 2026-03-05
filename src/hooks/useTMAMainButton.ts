'use client'

import { useEffect, useRef } from 'react'
import { mainButton } from '@telegram-apps/sdk'
import { useTMA } from './useTelegramApp'

interface MainButtonOpts {
  text: string
  isEnabled?: boolean
  isVisible?: boolean
  onClick: () => void
}

export function useTMAMainButton(opts: MainButtonOpts) {
  const { isTMA } = useTMA()
  const handlerRef = useRef(opts.onClick)
  useEffect(() => { handlerRef.current = opts.onClick })

  useEffect(() => {
    if (!isTMA || !mainButton.mount.isAvailable()) return

    mainButton.mount()
    const handler = () => handlerRef.current()
    if (mainButton.onClick.isAvailable()) mainButton.onClick(handler)

    return () => {
      if (mainButton.offClick.isAvailable()) mainButton.offClick(handler)
      mainButton.unmount()
    }
  }, [isTMA])

  useEffect(() => {
    if (!isTMA || !mainButton.setParams.isAvailable()) return
    mainButton.setParams({
      text: opts.text,
      isEnabled: opts.isEnabled ?? true,
      isVisible: opts.isVisible ?? true,
    })
  }, [isTMA, opts.text, opts.isEnabled, opts.isVisible])
}
