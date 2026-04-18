import { NextRequest, NextResponse } from 'next/server'

const DADATA_URL = 'https://suggestions.dadata.ru/suggestions/api/4_1/rs/suggest/address'
const DADATA_TOKEN = process.env.DADATA_TOKEN ?? ''

const MAX_QUERY_LENGTH = 200
const MAX_COUNT = 10

/** Allowed DaData API params beyond query/count (whitelist for security) */
const ALLOWED_PARAMS = new Set([
  'from_bound', 'to_bound', 'locations', 'locations_boost',
  'restrict_value', 'language',
])

export async function POST(req: NextRequest) {
  if (!DADATA_TOKEN) {
    return NextResponse.json({ suggestions: [] })
  }

  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const query = typeof body.query === 'string' ? body.query.slice(0, MAX_QUERY_LENGTH) : ''
  if (query.length < 3) {
    return NextResponse.json({ suggestions: [] })
  }

  const count = typeof body.count === 'number' ? Math.min(body.count, MAX_COUNT) : 7

  const extra: Record<string, unknown> = {}
  for (const key of Object.keys(body)) {
    if (ALLOWED_PARAMS.has(key)) extra[key] = body[key]
  }

  const res = await fetch(DADATA_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'Authorization': `Token ${DADATA_TOKEN}`,
    },
    body: JSON.stringify({ query, count, ...extra }),
  })

  if (!res.ok) {
    return NextResponse.json({ suggestions: [] }, { status: 502 })
  }

  const data = await res.json()
  return NextResponse.json({ suggestions: data.suggestions ?? [] })
}
