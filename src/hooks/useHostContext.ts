'use client'

import { createContext, useContext } from 'react'
import type { HostContext } from '@/lib/routes'

const HostCtx = createContext<HostContext>('dev')

export const HostContextProvider = HostCtx.Provider

export function useHostContext(): HostContext {
  const ctx = useContext(HostCtx)
  // Dev-only override: ?ctx=master|admin|support for local testing (blocked in production)
  if (ctx === 'dev' && process.env.NODE_ENV !== 'production' && typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search)
    const override = params.get('ctx')
    if (override === 'master' || override === 'admin' || override === 'support' || override === 'client') {
      return override as HostContext
    }
  }
  return ctx
}

/** Warns in production if context is 'dev' — catches missing Provider */
export function useHostContextStrict(): HostContext {
  const ctx = useContext(HostCtx)
  if (ctx === 'dev' && typeof window !== 'undefined' && process.env.NODE_ENV === 'production') {
    console.warn('[useHostContextStrict] HostContext is "dev" in production — missing HostContextProvider?')
  }
  return ctx
}
