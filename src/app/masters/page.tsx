import { publicFetch } from '@/lib/server/public-api'
import { MastersCatalogPage, type InitialQuery } from '@/features/masters/MastersCatalogPage'
import type { MasterProfileSummary, MasterSort, ServiceCategory } from '@/types/api'
import type { Metadata } from 'next'

const VALID_SORTS = new Set<MasterSort>(['DEFAULT', 'RATING', 'POPULAR', 'NEWEST', 'DISTANCE'])
const VALID_CATEGORIES = new Set<ServiceCategory>([
  'HAIR', 'NAILS', 'MAKEUP', 'BROWS_LASHES', 'MASSAGE', 'SKINCARE', 'HAIR_REMOVAL', 'OTHER',
])

/**
 * Normalize search params from the URL: drop invalid values,
 * ignore geolocation params (client-only).
 */
function normalizeSearchParams(
  sp: Record<string, string | string[] | undefined>,
): InitialQuery {
  const city = typeof sp.city === 'string' && sp.city ? sp.city : undefined
  const q = typeof sp.q === 'string' && sp.q.trim() ? sp.q.trim() : undefined

  const rawSort = typeof sp.sort === 'string' ? sp.sort : undefined
  const sort = rawSort && VALID_SORTS.has(rawSort as MasterSort)
    ? (rawSort as MasterSort)
    : undefined

  const rawCategory = typeof sp.category === 'string' ? sp.category : undefined
  const category = rawCategory && VALID_CATEGORIES.has(rawCategory as ServiceCategory)
    ? (rawCategory as ServiceCategory)
    : undefined

  return { city, q, sort, category }
}

/** Build the query string for the backend /masters endpoint */
function buildFetchPath(query: InitialQuery): string {
  const params = new URLSearchParams()
  if (query.city) params.set('city', query.city)
  if (query.q) params.set('q', query.q)
  if (query.sort && query.sort !== 'DEFAULT') params.set('sort', query.sort)
  if (query.category) params.set('category', query.category)
  const qs = params.toString()
  return qs ? `/masters?${qs}` : '/masters'
}

export async function generateMetadata(
  { searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> },
): Promise<Metadata> {
  const sp = await searchParams
  const query = normalizeSearchParams(sp)
  const isFiltered = !!(query.q || query.category)

  const title = query.city
    ? `Мастера красоты в ${query.city} — Qleex`
    : 'Мастера красоты — Qleex'

  const description = query.city
    ? `Запись к мастерам красоты в ${query.city}. Маникюр, причёски, макияж и другие услуги.`
    : 'Мгновенная запись к мастерам красоты. Маникюр, причёски, макияж, брови и ресницы.'

  return {
    title,
    description,
    ...(isFiltered && { robots: 'noindex' }),
  }
}

export default async function MastersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const sp = await searchParams
  const query = normalizeSearchParams(sp)

  const masters = await publicFetch<MasterProfileSummary[]>(
    buildFetchPath(query),
    { revalidate: 60 },
  )

  return <MastersCatalogPage initialQuery={query} initialData={masters} />
}
