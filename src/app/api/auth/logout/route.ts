import { NextRequest, NextResponse } from 'next/server'
import { sameOrigin } from '@/lib/server/bff-security'

const RT_COOKIE = 'qleex_rt'

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) {
    return NextResponse.json({ error: 'Cross-origin request rejected' }, { status: 403 })
  }
  const res = NextResponse.json({ ok: true })
  res.cookies.delete({ name: RT_COOKIE, path: '/api/auth' })
  return res
}
