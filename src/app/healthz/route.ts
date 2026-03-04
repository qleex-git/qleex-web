const version = process.env.NEXT_PUBLIC_COMMIT_SHA
  || process.env.VERCEL_GIT_COMMIT_SHA
  || 'dev'

export function GET() {
  return Response.json(
    { status: 'ok', timestamp: new Date().toISOString(), version },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
