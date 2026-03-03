import { NextRequest, NextResponse } from 'next/server'
import { decideDebug, type Decision } from '@/lib/routes'

// ─── Helpers ─────────────────────────────────────────────────────────

function toUrlFromRelative(base: URL, pathWithSearch: string): URL {
  const url = new URL(base.href)
  const q = pathWithSearch.indexOf('?')
  if (q === -1) {
    url.pathname = pathWithSearch
    url.search = ''
  } else {
    url.pathname = pathWithSearch.slice(0, q) || '/'
    url.search = pathWithSearch.slice(q)
  }
  return url
}

function applyHeaders(res: NextResponse, headers?: Record<string, string>) {
  if (!headers) return
  for (const [k, v] of Object.entries(headers)) {
    res.headers.set(k, v)
  }
}

// ─── applyDecision ───────────────────────────────────────────────────

export function applyDecision(decision: Decision, request: NextRequest): NextResponse {
  switch (decision.kind) {
    case 'next': {
      const res = NextResponse.next()
      applyHeaders(res, decision.headers)
      return res
    }
    case 'redirect': {
      const loc = decision.location
      const isAbsolute = /^https?:\/\//i.test(loc)
      const target = isAbsolute ? loc : toUrlFromRelative(request.nextUrl, loc)
      return NextResponse.redirect(target, decision.status)
    }
    case 'rewrite': {
      const target = toUrlFromRelative(request.nextUrl, decision.destination)
      const res = NextResponse.rewrite(target)
      applyHeaders(res, decision.headers)
      return res
    }
  }
}

// ─── Middleware ───────────────────────────────────────────────────────

export function middleware(request: NextRequest) {
  const { decision, ruleId, ctx } = decideDebug({
    hostHeader: request.headers.get('host') || '',
    pathname: request.nextUrl.pathname,
    search: request.nextUrl.search,
  })

  const res = applyDecision(decision, request)

  // SEO: prevent indexing on non-client hosts
  if (ctx === 'master' || ctx === 'admin') {
    res.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet')
  }

  if (process.env.NODE_ENV !== 'production') {
    res.headers.set('x-route-rule', ruleId)
    res.headers.set('x-route-kind', decision.kind)
  }

  return res
}

// ─── Matcher (optimization — routes.ts passthrough is the safety net) ─

export const config = {
  matcher: [
    '/((?!_next/|api/|icons/|manifest|sitemap|robots\\.txt|favicon\\.ico|sw\\.js|~offline|healthz|monitoring|__nextjs|\\.well-known/).*)',
  ],
}
