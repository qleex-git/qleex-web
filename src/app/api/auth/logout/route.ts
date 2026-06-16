import { NextRequest, NextResponse } from 'next/server'
import { clearLegacyRtCookie, rtCookieDomain, sameOrigin } from '@/lib/server/bff-security'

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
  return res
}
