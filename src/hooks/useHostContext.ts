'use client'

import { createContext, useContext } from 'react'
import type { HostContext } from '@/lib/routes'

const HostCtx = createContext<HostContext>('dev')

export const HostContextProvider = HostCtx.Provider

export function useHostContext(): HostContext {
  return useContext(HostCtx)
}

/** Warns in production if context is 'dev' — catches missing Provider */
export function useHostContextStrict(): HostContext {
  const ctx = useContext(HostCtx)
  if (ctx === 'dev' && typeof window !== 'undefined' && process.env.NODE_ENV === 'production') {
    console.warn('[useHostContextStrict] HostContext is "dev" in production — missing HostContextProvider?')
  }
  return ctx
}
