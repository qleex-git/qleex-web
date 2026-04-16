import { NextRequest, NextResponse } from 'next/server'

const DADATA_URL = 'https://suggestions.dadata.ru/suggestions/api/4_1/rs/suggest/address'
const DADATA_TOKEN = process.env.DADATA_TOKEN ?? ''

const MAX_QUERY_LENGTH = 200
const MAX_COUNT = 10

export async function POST(req: NextRequest) {
  if (!DADATA_TOKEN) {
    return NextResponse.json({ suggestions: [] })
  }

  let body: { query?: unknown; count?: unknown }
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

  const res = await fetch(DADATA_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'Authorization': `Token ${DADATA_TOKEN}`,
    },
    body: JSON.stringify({ query, count }),
  })

  if (!res.ok) {
    return NextResponse.json({ suggestions: [] }, { status: 502 })
  }

  const data = await res.json()
  return NextResponse.json({ suggestions: data.suggestions ?? [] })
}
