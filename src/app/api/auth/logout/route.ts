import { NextResponse } from 'next/server'

const RT_COOKIE = 'qleex_rt'

export async function POST() {
  const res = NextResponse.json({ ok: true })
  res.cookies.delete({ name: RT_COOKIE, path: '/api/auth' })
  return res
}
