import { publicFetch } from '@/lib/server/public-api'
import { MastersCatalogPage, type InitialQuery } from '@/features/masters/MastersCatalogPage'
import { resolveCityName, resolveCityPrepositional, findCityByToken } from '@/stores/city'
import { parseCategoryParam } from '@/lib/categories'
import type { MasterProfileSummary, MasterSort } from '@/types/api'
import type { Metadata } from 'next'
import { JsonLd } from '@/components/seo/JsonLd'
import { breadcrumbSchema } from '@/lib/seo/schema'
import { isIndexableHost } from '@/lib/seo/host-gate'

const VALID_SORTS = new Set<MasterSort>(['DEFAULT', 'RATING', 'POPULAR', 'NEWEST', 'DISTANCE'])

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

  // parseCategoryParam также маппит легаси-значения v1 (HAIR → HAIRCUTS):
  // старые диплинки продолжают фильтровать, а не падать в unfiltered list.
  const category = parseCategoryParam(typeof sp.category === 'string' ? sp.category : undefined)

  // Ярусная выдача — только при явном opt-in вместе с q+category.
  const tiered = sp.tiered === 'true' && !!q && !!category ? true : undefined

  return { city, q, sort, category, tiered }
}

/** Build the query string for the backend /masters endpoint */
function buildFetchPath(query: InitialQuery): string {
  const params = new URLSearchParams()
  // The URL carries a city *slug/id* (e.g. `ekaterinburg`), but the backend
  // filters by city *name* (`LOWER(mp.city) = LOWER(:city)`, e.g. «Екатеринбург»).
  // Resolve before fetching, otherwise SSR always returns an empty list and the
  // page only recovers via a client-side refetch keyed on the store city name.
  if (query.city) params.set('city', resolveCityName(query.city) ?? query.city)
  if (query.q) params.set('q', query.q)
  if (query.sort && query.sort !== 'DEFAULT') params.set('sort', query.sort)
  if (query.category) params.set('category', query.category)
  if (query.tiered) params.set('tiered', 'true')
  const qs = params.toString()
  return qs ? `/masters?${qs}` : '/masters'
}

export async function generateMetadata(
  { searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> },
): Promise<Metadata> {
  const sp = await searchParams
  const query = normalizeSearchParams(sp)
  // A date/time availability refinement is a transient, user-specific view —
  // noindex it alongside q/category-filtered pages.
  const isFiltered = !!(query.q || query.category || sp.date)

  // Display the human city NAME, not the URL slug (`ekaterinburg` → «Екатеринбург»).
  // Оба заголовка ниже — фразы с предлогом «в», поэтому нужен ПРЕДЛОЖНЫЙ падеж
  // («в Екатеринбурге», не «в Екатеринбург»); см. `cityPrepositional`.
  const inCity = query.city ? resolveCityPrepositional(query.city) : undefined

  const title = inCity
    ? `Мастера красоты в ${inCity} — Qleex`
    : 'Мастера красоты — Qleex'

  const description = inCity
    ? `Запись к мастерам красоты в ${inCity}. Маникюр, причёски, макияж и другие услуги.`
    : 'Мгновенная запись к мастерам красоты. Маникюр, причёски, макияж, брови и ресницы.'

  // Canonical: фильтрованные виды (noindex) консолидируем на голый каталог.
  // City-вид НЕ самоканоничен — он дублирует выделенный лендинг /cities/<slug>
  // (тот же интент «мастера в городе», но богаче: H1, FAQ, перелинковка). Чтобы
  // не расщеплять сигналы между двумя индексируемыми URL, указываем canonical на
  // лендинг. Неизвестный город → падаем на голый каталог.
  const cityForCanonical = !isFiltered && query.city ? findCityByToken(query.city) : undefined
  const canonical = cityForCanonical
    ? `https://qleex.com/cities/${cityForCanonical.slug}`
    : 'https://qleex.com/masters'

  return {
    title,
    description,
    alternates: { canonical },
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
  )

  // Breadcrumb только на каноничном (нефильтрованном) каталоге — фильтрованные
  // виды (q/category/date) помечены robots:noindex в generateMetadata.
  const isFiltered = !!(query.q || query.category || sp.date)
  const emitSchema = !isFiltered && (await isIndexableHost())

  return (
    <>
      {emitSchema && (
        <JsonLd
          id="schema-masters"
          data={breadcrumbSchema([
            { name: 'Главная', url: '/' },
            { name: 'Мастера', url: '/masters' },
          ])}
        />
      )}
      <MastersCatalogPage initialQuery={query} initialData={masters} />
    </>
  )
}
