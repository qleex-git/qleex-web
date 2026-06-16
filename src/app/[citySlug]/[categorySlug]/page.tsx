import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { publicFetch } from '@/lib/server/public-api'
import { isIndexableHost } from '@/lib/seo/host-gate'
import {
  CATEGORY_OPTIONS,
  categoryToSlug,
  slugToCategory,
  getCategoryLabel,
} from '@/lib/categories'
import { FALLBACK_CITIES, findCityByToken } from '@/stores/city'
import type { MasterProfileSummary } from '@/types/api'
import { SeoCatalogLanding } from '@/features/landing/SeoCatalogLanding'

/**
 * Корневой двухсегментный маршрут — самый частотный класс локального спроса
 * («маникюр в москве» → /moscow/manicure). Next.js отдаёт статические сегменты
 * приоритетом, поэтому `/master/...`, `/admin/...`, `/categories/...` сюда НЕ
 * попадают; ловятся только неизвестные первые сегменты, и оба сегмента строго
 * валидируются (иначе 404).
 *
 * Динамический рендер (no-store fetch + headers()), поэтому generateStaticParams
 * и route-revalidate отсутствуют — они были бы no-op. Пустые комбинации
 * (нет предложения) уходят в no-index, чтобы не плодить тонкий контент.
 */
function fetchCityCategoryMasters(cityName: string, category: string) {
  return publicFetch<MasterProfileSummary[]>(
    `/masters?city=${encodeURIComponent(cityName)}&category=${category}`,
  )
}

export async function generateMetadata(
  { params }: { params: Promise<{ citySlug: string; categorySlug: string }> },
): Promise<Metadata> {
  const { citySlug, categorySlug } = await params
  const city = findCityByToken(citySlug)
  const category = slugToCategory(categorySlug)
  if (!city || !category) return { title: 'Страница не найдена — Qleex', robots: 'noindex, nofollow' }

  const label = getCategoryLabel(category)
  const masters = await fetchCityCategoryMasters(city.name, category)
  const empty = !masters || masters.length === 0

  return {
    title: `${label} в ${city.name} — онлайн-запись к мастеру — Qleex`,
    description: `${label} в ${city.name}: мастера с онлайн-записью, портфолио, цены и отзывы. Выберите свободный слот и запишитесь за минуту — без звонков.`,
    alternates: { canonical: `https://qleex.com/${city.slug}/${categoryToSlug(category)}` },
    // Большинство комбинаций город×услуга на старте пустые — не индексируем их,
    // пока нет мастеров (пометка снимется автоматически с появлением предложения).
    ...(empty && { robots: 'noindex' }),
  }
}

export default async function CityCategoryLandingPage(
  { params }: { params: Promise<{ citySlug: string; categorySlug: string }> },
) {
  const { citySlug, categorySlug } = await params
  const city = findCityByToken(citySlug)
  const category = slugToCategory(categorySlug)
  if (!city || !category) notFound()

  const label = getCategoryLabel(category)
  const masters = await fetchCityCategoryMasters(city.name, category)
  const emitSchema = await isIndexableHost()

  // Перелинковка: другие услуги в этом же городе.
  const categoryLinks = CATEGORY_OPTIONS.filter((c) => c.value !== category).map((c) => ({
    name: `${c.label} — ${city.name}`,
    href: `/${city.slug}/${categoryToSlug(c.value)}`,
  }))

  // …и эта услуга в других популярных городах.
  const cityLinks = FALLBACK_CITIES.filter((c) => c.isPopular && c.id !== city.id).map((c) => ({
    name: `${label} — ${c.name}`,
    href: `/${c.slug}/${categoryToSlug(category)}`,
  }))

  return (
    <SeoCatalogLanding
      h1={`${label} в ${city.name}`}
      intro={`${label} в ${city.name} с онлайн-записью: проверенные мастера, портфолио, цены и отзывы. Выберите специалиста и свободное время — подтверждение приходит сразу, звонить не нужно.`}
      breadcrumb={[
        { name: 'Главная', url: '/' },
        { name: city.name, url: `/cities/${city.slug}` },
        { name: label, url: `/${city.slug}/${categoryToSlug(category)}` },
      ]}
      related={[
        { heading: `Другие услуги в ${city.name}`, links: categoryLinks },
        { heading: `${label} в других городах`, links: cityLinks },
      ]}
      faq={[
        {
          q: `Сколько стоит «${label.toLowerCase()}» в ${city.name}?`,
          a: `Цены зависят от мастера и указаны в каждой карточке. Итоговую сумму вы видите до подтверждения записи.`,
        },
        {
          q: `Как записаться на «${label.toLowerCase()}» в ${city.name}?`,
          a: 'Выберите мастера и свободное время в его расписании — запись подтверждается онлайн, без звонков и ожидания.',
        },
      ]}
      initialQuery={{ city: city.slug, category }}
      initialData={masters}
      emitSchema={emitSchema}
    />
  )
}
