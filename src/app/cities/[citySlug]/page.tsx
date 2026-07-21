import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { fetchLandingData } from '@/lib/api/landing-cache'
import { isIndexableHost } from '@/lib/seo/host-gate'
import { cityPrepositional, findCityByToken } from '@/stores/city'
import { SeoCatalogLanding } from '@/features/landing/SeoCatalogLanding'
import {
  servicesInCityLinks,
  otherCityLinks,
  cityFaq,
  usableSummary,
} from '@/features/landing/landingContent'

// Динамический рендер (см. /categories/[slug] — те же причины: no-store fetch +
// headers()). Без generateStaticParams / route-revalidate: они тут no-op.
//
// Кэшируются ДАННЫЕ, а не рендер: `fetchLandingData` (`@/lib/api/landing-cache`).
// Каталог фильтруется по ИМЕНИ города, агрегат адресуется СЛАГОМ — оба значения
// уезжают в область и оба входят в ключ кэша, чтобы выдача одного города
// никогда не легла под ключ другого. null/пусто → no-index.

export async function generateMetadata(
  { params }: { params: Promise<{ citySlug: string }> },
): Promise<Metadata> {
  const { citySlug } = await params
  const city = findCityByToken(citySlug)
  if (!city) return { title: 'Страница не найдена — Qleex', robots: 'noindex, nofollow' }

  // Та же запись кэша, что и у компонента (ключ = область).
  const { masters } = await fetchLandingData({ citySlug: city.slug, cityName: city.name })
  const empty = !masters || masters.length === 0
  // Предложный падеж — «в Москве», не «в Москва». Источник — бэкенд
  // (`CityDto.namePrepositional`), локальное зеркало для SSR-бутстрапа.
  const inCity = cityPrepositional(city)

  return {
    title: `Мастера красоты в ${inCity} — онлайн-запись — Qleex`,
    description: `Мастера красоты в ${inCity} с онлайн-записью: маникюр, стрижки, окрашивание, брови, ресницы, макияж и массаж. Портфолио, цены, отзывы и запись за минуту.`,
    // Канон всегда на slug (даже если зашли по id/имени) — без дублей в индексе.
    alternates: { canonical: `https://qleex.com/cities/${city.slug}` },
    ...(empty && { robots: 'noindex' }),
  }
}

export default async function CityLandingPage(
  { params }: { params: Promise<{ citySlug: string }> },
) {
  const { citySlug } = await params
  const city = findCityByToken(citySlug)
  if (!city) notFound()

  // Каталог и агрегат внутри `fetchLandingData` — ПАРАЛЛЕЛЬНО: обогащение не
  // имеет права добавлять раунд-трип к TTFB посадочной, и оно не блокирует
  // рендер (на любой ошибке — null, а не исключение).
  const { masters, summary } = await fetchLandingData({
    citySlug: city.slug,
    cityName: city.name,
  })
  // Обогащение имеет право утверждать что-либо ТОЛЬКО поверх непустого
  // списка — см. `usableSummary`. Один и тот же гейт для FAQ и для блоков.
  const enrichment = usableSummary(summary, masters)
  const emitSchema = await isIndexableHost()
  const inCity = cityPrepositional(city)

  return (
    <SeoCatalogLanding
      h1={`Мастера красоты в ${inCity}`}
      summary={enrichment}
      scope={{ citySlug: city.slug }}
      labels={{ cityName: city.name }}
      canonicalPath={`/cities/${city.slug}`}
      intro={`Запись к мастерам красоты в ${inCity} онлайн: маникюр, причёски, окрашивание, брови, ресницы, макияж и массаж. Смотрите портфолио и отзывы, выбирайте свободное время — без звонков.`}
      breadcrumb={[
        { name: 'Главная', url: '/' },
        { name: 'Города', url: '/cities' },
        { name: city.name, url: `/cities/${city.slug}` },
      ]}
      related={[servicesInCityLinks(city), otherCityLinks(city.id)]}
      faq={cityFaq(inCity, enrichment)}
      initialQuery={{ city: city.slug }}
      initialData={masters}
      emitSchema={emitSchema}
    />
  )
}
