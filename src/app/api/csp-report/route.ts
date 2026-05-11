import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import * as Sentry from '@sentry/nextjs'
import { resolveClientIp } from '@/lib/server/bff-security'
import { checkRateLimit } from '@/lib/server/rate-limit'

// Minimal CSP report shape — only validate the fields we actually log.
// Browsers send a wide variety of extra keys; we ignore unknown fields.
const CspReportSchema = z.object({
  'csp-report': z.object({
    'document-uri': z.string().max(1024).optional(),
    'violated-directive': z.string().max(256).optional(),
    'blocked-uri': z.string().max(1024).optional(),
    'effective-directive': z.string().max(256).optional(),
    'original-policy': z.string().max(4096).optional(),
    'status-code': z.number().optional(),
  }).passthrough().optional(),
}).passthrough()

export async function POST(request: NextRequest): Promise<NextResponse> {
  const ip = resolveClientIp(request)
  const limit = await checkRateLimit({
    bucket: 'bff:csp-report',
    identifier: ip,
    windowMs: 60_000,
    max: 20,
  })
  if (!limit.allowed) {
    return new NextResponse(null, { status: 429 })
  }

  try {
    const raw = await request.json()
    const parsed = CspReportSchema.safeParse(raw)
    const report = parsed.success
      ? (parsed.data['csp-report'] ?? parsed.data)
      : raw
    Sentry.captureEvent({
      level: 'warning',
      message: 'CSP Violation',
      extra: { report },
    })
  } catch {
    // ignore parse errors — browser may send application/csp-report with unusual shape
  }
  return new NextResponse(null, { status: 204 })
}
