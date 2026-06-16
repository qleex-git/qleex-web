import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { publicFetch } from '@/lib/server/public-api'
import { isIndexableHost } from '@/lib/seo/host-gate'
import { CATEGORY_OPTIONS, categoryToSlug } from '@/lib/categories'
import { FALLBACK_CITIES, findCityByToken } from '@/stores/city'
import type { MasterProfileSummary } from '@/types/api'
import { SeoCatalogLanding } from '@/features/landing/SeoCatalogLanding'

// Динамический рендер (см. /categories/[slug] — те же причины: no-store fetch +
// headers()). Без generateStaticParams / route-revalidate: они тут no-op.

/** Каталог города (бэкенд фильтрует по ИМЕНИ города). null/пусто → no-index. */
function fetchCityMasters(cityName: string) {
  return publicFetch<MasterProfileSummary[]>(`/masters?city=${encodeURIComponent(cityName)}`)
}

export async function generateMetadata(
  { params }: { params: Promise<{ citySlug: string }> },
): Promise<Metadata> {
  const { citySlug } = await params
  const city = findCityByToken(citySlug)
  if (!city) return { title: 'Страница не найдена — Qleex', robots: 'noindex, nofollow' }

  const masters = await fetchCityMasters(city.name)
  const empty = !masters || masters.length === 0

  return {
    title: `Мастера красоты в ${city.name} — онлайн-запись — Qleex`,
    description: `Мастера красоты в ${city.name} с онлайн-записью: маникюр, стрижки, окрашивание, брови, ресницы, макияж и массаж. Портфолио, цены, отзывы и запись за минуту.`,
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

  const masters = await fetchCityMasters(city.name)
  const emitSchema = await isIndexableHost()

  // Перелинковка: все услуги в этом городе (город × категория).
  const categoryLinks = CATEGORY_OPTIONS.map((c) => ({
    name: `${c.label} — ${city.name}`,
    href: `/${city.slug}/${categoryToSlug(c.value)}`,
  }))

  // …и тот же раздел в других популярных городах.
  const otherCityLinks = FALLBACK_CITIES.filter((c) => c.isPopular && c.id !== city.id).map((c) => ({
    name: c.name,
    href: `/cities/${c.slug}`,
  }))

  return (
    <SeoCatalogLanding
      h1={`Мастера красоты в ${city.name}`}
      intro={`Запись к мастерам красоты в ${city.name} онлайн: маникюр, причёски, окрашивание, брови, ресницы, макияж и массаж. Смотрите портфолио и отзывы, выбирайте свободное время — без звонков.`}
      breadcrumb={[
        { name: 'Главная', url: '/' },
        { name: 'Города', url: '/cities' },
        { name: city.name, url: `/cities/${city.slug}` },
      ]}
      related={[
        { heading: `Услуги в ${city.name}`, links: categoryLinks },
        { heading: 'Другие города', links: otherCityLinks },
      ]}
      faq={[
        {
          q: `Как найти мастера красоты в ${city.name}?`,
          a: `Выберите услугу и удобное время — на Qleex собраны мастера ${city.name} с онлайн-записью, реальными отзывами и актуальным расписанием.`,
        },
        {
          q: 'Нужно ли звонить, чтобы записаться?',
          a: 'Нет. Запись подтверждается онлайн: вы выбираете свободный слот в расписании мастера и сразу получаете подтверждение.',
        },
      ]}
      initialQuery={{ city: city.slug }}
      initialData={masters}
      emitSchema={emitSchema}
    />
  )
}
