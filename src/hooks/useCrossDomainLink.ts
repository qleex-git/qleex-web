'use client'

import { useHostContext } from './useHostContext'
import { toCtxPath, joinOrigin, getOriginForContext, getSupportOrigin, getAuthUrl } from '@/lib/urls'
import type { HostContext } from '@/lib/routes'

type NavCtx = Exclude<HostContext, 'dev' | 'unknown'>

interface InternalLink {
  href: string
  kind: 'internal'
  props: { href: string }
}

interface ExternalLink {
  href: string
  kind: 'external'
  props: { href: string; rel: 'noopener noreferrer' }
}

export type CrossDomainLinkResult = InternalLink | ExternalLink

interface CrossDomainLinkOptions {
  returnTo?: string
}

export function useCrossDomainLink(
  targetCtx: NavCtx,
  path: string,
  options?: CrossDomainLinkOptions,
): CrossDomainLinkResult {
  const currentCtx = useHostContext()

  // Dev: use cross-origin URLs if configured, otherwise internal prefixes
  if (currentCtx === 'dev') {
    const origin = targetCtx === 'support'
      ? getSupportOrigin()
      : getOriginForContext(targetCtx as Exclude<HostContext, 'dev' | 'support' | 'unknown'>)
    const currentOrigin = typeof window !== 'undefined' ? window.location.origin : ''
    // If a dedicated origin is configured (e.g. master.localhost:3000), use cross-origin link
    if (origin && origin !== currentOrigin) {
      let href = joinOrigin(origin, path)
      if (options?.returnTo) {
        href += `?returnTo=${encodeURIComponent(options.returnTo)}`
      }
      return { href, kind: 'external', props: { href, rel: 'noopener noreferrer' } }
    }
    // Fallback: same origin with internal prefixes
    let href = toCtxPath(targetCtx, path, 'dev')
    if (options?.returnTo) {
      href += `?returnTo=${encodeURIComponent(options.returnTo)}`
    }
    return { href, kind: 'internal', props: { href } }
  }

  // Same host: relative path (SPA navigation)
  if (currentCtx === targetCtx) {
    let href = path
    if (options?.returnTo) {
      href += `?returnTo=${encodeURIComponent(options.returnTo)}`
    }
    return { href, kind: 'internal', props: { href } }
  }

  // Cross-host: absolute URL
  // If path is /auth with returnTo → use getAuthUrl for sanitization
  if (path === '/auth' && options?.returnTo && targetCtx !== 'support') {
    const href = getAuthUrl(targetCtx as Exclude<HostContext, 'dev' | 'support' | 'unknown'>, options.returnTo)
    return { href, kind: 'external', props: { href, rel: 'noopener noreferrer' } }
  }

  const origin = targetCtx === 'support'
    ? getSupportOrigin()
    : getOriginForContext(targetCtx as Exclude<HostContext, 'dev' | 'support' | 'unknown'>)
  const href = joinOrigin(origin, path)
  return { href, kind: 'external', props: { href, rel: 'noopener noreferrer' } }
}
