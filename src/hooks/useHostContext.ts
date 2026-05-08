'use client'

import { createContext, useContext, useSyncExternalStore } from 'react'
import type { HostContext } from '@/lib/routes'

const HostCtx = createContext<HostContext>('dev')

export const HostContextProvider = HostCtx.Provider

function readDevCtxOverride(): HostContext | null {
  if (typeof window === 'undefined' || process.env.NODE_ENV === 'production') return null
  const override = new URLSearchParams(window.location.search).get('ctx')
  if (override === 'master' || override === 'admin' || override === 'support' || override === 'client') {
    return override as HostContext
  }
  return null
}

// `useSyncExternalStore` lets us defer reading `window.location.search` until after
// hydration. The server snapshot is `null`, so SSR HTML matches the client's first
// paint; the client snapshot reads the URL only when React subscribes to it post-mount.
// Without this, server rendered with HostCtx='dev' but client's same-render URL read
// produced an override → CrossDomainLink href differed and React warned on hydration.
const noopSubscribe = () => () => {}
function useDevCtxOverride(): HostContext | null {
  return useSyncExternalStore(noopSubscribe, readDevCtxOverride, () => null)
}

export function useHostContext(): HostContext {
  const ctx = useContext(HostCtx)
  const override = useDevCtxOverride()
  // Override only applies when the host is `dev` — production builds don't read URL,
  // and a real subdomain context already reflects the desired host.
  return ctx === 'dev' && override ? override : ctx
}

/** Warns in production if context is 'dev' — catches missing Provider */
export function useHostContextStrict(): HostContext {
  const ctx = useContext(HostCtx)
  if (ctx === 'dev' && typeof window !== 'undefined' && process.env.NODE_ENV === 'production') {
    console.warn('[useHostContextStrict] HostContext is "dev" in production — missing HostContextProvider?')
  }
  return ctx
}
