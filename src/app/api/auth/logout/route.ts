import { NextRequest, NextResponse } from 'next/server'
import { rtCookieDomain, sameOrigin } from '@/lib/server/bff-security'

const RT_COOKIE = 'qleex_rt'

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) {
    return NextResponse.json({ error: 'Cross-origin request rejected' }, { status: 403 })
  }
  const res = NextResponse.json({ ok: true })
  // Must carry the same domain used at set time, otherwise the browser keeps
  // the shared `.qleex.com` cookie and the user stays logged in across subdomains.
  res.cookies.delete({ name: RT_COOKIE, path: '/api/auth', domain: rtCookieDomain(req) })
  return res
}
