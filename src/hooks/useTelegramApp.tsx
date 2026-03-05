'use client'

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { isTelegramMiniApp, getRawInitData } from '@/lib/telegram'
import * as sdk from '@telegram-apps/sdk'

interface TMAState {
  /** null = still detecting, false = not TMA, true = TMA */
  isTMA: boolean | null
  rawInitData?: string
}

const TMAContext = createContext<TMAState>({ isTMA: null })

export function useTMA(): TMAState {
  return useContext(TMAContext)
}

export function TMAProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<TMAState>({ isTMA: null })

  useEffect(() => {
    if (!isTelegramMiniApp()) {
      // Schedule to avoid react-hooks/set-state-in-effect
      queueMicrotask(() => setState({ isTMA: false }))
      return
    }

    try {
      const cleanup = sdk.init()

      if (sdk.miniApp.mountSync.isAvailable()) sdk.miniApp.mountSync()
      if (sdk.themeParams.mountSync.isAvailable()) sdk.themeParams.mountSync()
      if (sdk.themeParams.bindCssVars.isAvailable()) sdk.themeParams.bindCssVars()
      if (sdk.miniApp.bindCssVars.isAvailable()) sdk.miniApp.bindCssVars()
      if (sdk.viewport.expand.isAvailable()) sdk.viewport.expand()
      if (sdk.viewport.bindCssVars.isAvailable()) sdk.viewport.bindCssVars()
      if (sdk.miniApp.ready.isAvailable()) sdk.miniApp.ready()

      document.documentElement.setAttribute('data-tma', 'true')

      queueMicrotask(() => setState({ isTMA: true, rawInitData: getRawInitData() }))

      return () => {
        document.documentElement.removeAttribute('data-tma')
        cleanup()
      }
    } catch {
      queueMicrotask(() => setState({ isTMA: false }))
    }
  }, [])

  return (
    <TMAContext value={state}>
      {children}
    </TMAContext>
  )
}
