import { NextRequest, NextResponse } from 'next/server'
import * as Sentry from '@sentry/nextjs'

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = await request.json() as Record<string, unknown>
    const report = body['csp-report'] ?? body
    Sentry.captureEvent({
      level: 'warning',
      message: 'CSP Violation',
      extra: { report },
    })
  } catch {
    // ignore parse errors — browser may send empty body
  }
  return new NextResponse(null, { status: 204 })
}
