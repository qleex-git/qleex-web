import { NextRequest, NextResponse } from 'next/server'
import { clearStaleRtCookies, legacyRtCookieDomain, rtCookieDomain, RT_COOKIE_PATH, sameOrigin } from '@/lib/server/bff-security'

const RT_COOKIE = 'qleex_rt'

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) {
    return NextResponse.json({ error: 'Cross-origin request rejected' }, { status: 403 })
  }
  const res = NextResponse.json({ ok: true })
  // Delete the current host-only root-path cookie ...
  res.cookies.delete({ name: RT_COOKIE, path: RT_COOKIE_PATH, domain: rtCookieDomain() })
  // ... and every stale/legacy `qleex_rt` scope (old `/api/auth`-path host-only +
  // `.qleex.com`-shared variants), raw headers + last mutation — otherwise the
  // browser keeps one and the user stays logged in / it shadows the next login.
  clearStaleRtCookies(res, req)
  // ... and the legacy `.qleex.com`-shared device cookie (qleex_did), same
  // reason: a browser still holding it would shadow the host-only one. Raw
  // header (not res.cookies.delete) so it coexists with any host-only mutation.
  // The legacy did was written non-HttpOnly with Path=/ (see lib/device-id.ts).
  if (legacyRtCookieDomain(req)) {
    res.headers.append('set-cookie', 'qleex_did=; Path=/; Domain=.qleex.com; Max-Age=0')
  }
  return res
}
