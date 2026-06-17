import { NextRequest, NextResponse } from 'next/server'
import { clearLegacyRtCookie, legacyRtCookieDomain, rtCookieDomain, sameOrigin } from '@/lib/server/bff-security'

const RT_COOKIE = 'qleex_rt'

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) {
    return NextResponse.json({ error: 'Cross-origin request rejected' }, { status: 403 })
  }
  const res = NextResponse.json({ ok: true })
  // Delete the host-only cookie (current set domain) ...
  res.cookies.delete({ name: RT_COOKIE, path: '/api/auth', domain: rtCookieDomain() })
  // ... and the legacy `.qleex.com`-shared cookie (raw header, last mutation),
  // otherwise the browser keeps it and the user stays logged in across subdomains.
  clearLegacyRtCookie(res, req)
  // ... and the legacy `.qleex.com`-shared device cookie (qleex_did), same
  // reason: a browser still holding it would shadow the host-only one. Raw
  // header (not res.cookies.delete) so it coexists with any host-only mutation.
  // The legacy did was written non-HttpOnly with Path=/ (see lib/device-id.ts).
  if (legacyRtCookieDomain(req)) {
    res.headers.append('set-cookie', 'qleex_did=; Path=/; Domain=.qleex.com; Max-Age=0')
  }
  return res
}
