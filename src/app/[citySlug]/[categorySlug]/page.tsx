import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { fetchLandingData } from '@/lib/api/landing-cache'
import { isIndexableHost } from '@/lib/seo/host-gate'
import { categoryToSlug, slugToCategory, getCategoryLabel } from '@/lib/categories'
import { cityPrepositional, findCityByToken } from '@/stores/city'
import { SeoCatalogLanding } from '@/features/landing/SeoCatalogLanding'
import {
  otherServicesInCityLinks,
  categoryInOtherCitiesLinks,
  cityCategoryFaq,
  usableSummary,
} from '@/features/landing/landingContent'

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
 *
 * Самый горячий класс URL (город × услуга — сотни комбинаций), поэтому именно
 * здесь кэш ДАННЫХ окупается сильнее всего: `fetchLandingData`
 * (`@/lib/api/landing-cache`) держит каталог + агрегат под ключом, в который
 * входят И слаг города (адресует агрегат), И имя города (фильтрует каталог),
 * И категория.
 */

export async function generateMetadata(
  { params }: { params: Promise<{ citySlug: string; categorySlug: string }> },
): Promise<Metadata> {
  const { citySlug, categorySlug } = await params
  const city = findCityByToken(citySlug)
  const category = slugToCategory(categorySlug)
  if (!city || !category) return { title: 'Страница не найдена — Qleex', robots: 'noindex, nofollow' }

  const label = getCategoryLabel(category)
  // Та же запись кэша, что и у компонента (ключ = область).
  const { masters } = await fetchLandingData({
    citySlug: city.slug,
    cityName: city.name,
    category,
  })
  const empty = !masters || masters.length === 0
  // Предложный падеж — «в Москве», не «в Москва» (см. `cityPrepositional`).
  const inCity = cityPrepositional(city)

  return {
    title: `${label} в ${inCity} — онлайн-запись к мастеру — Qleex`,
    description: `${label} в ${inCity}: мастера с онлайн-записью, портфолио, цены и отзывы. Выберите свободный слот и запишитесь за минуту — без звонков.`,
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
  // Параллельно — см. соседние посадочные: обогащение не удлиняет TTFB и не
  // может уронить страницу (на любой ошибке — null).
  const { masters, summary } = await fetchLandingData({
    citySlug: city.slug,
    cityName: city.name,
    category,
  })
  // Тот же гейт, что и на остальных посадочных (`usableSummary`).
  const enrichment = usableSummary(summary, masters)
  const emitSchema = await isIndexableHost()
  const inCity = cityPrepositional(city)

  return (
    <SeoCatalogLanding
      h1={`${label} в ${inCity}`}
      summary={enrichment}
      scope={{ citySlug: city.slug, category }}
      labels={{ cityName: city.name, categoryLabel: label }}
      canonicalPath={`/${city.slug}/${categoryToSlug(category)}`}
      intro={`${label} в ${inCity} с онлайн-записью: проверенные мастера, портфолио, цены и отзывы. Выберите специалиста и свободное время — подтверждение приходит сразу, звонить не нужно.`}
      breadcrumb={[
        { name: 'Главная', url: '/' },
        { name: city.name, url: `/cities/${city.slug}` },
        { name: label, url: `/${city.slug}/${categoryToSlug(category)}` },
      ]}
      related={[
        otherServicesInCityLinks(city, category),
        categoryInOtherCitiesLinks(category, label, city.id),
      ]}
      faq={cityCategoryFaq(label, inCity, enrichment)}
      initialQuery={{ city: city.slug, category }}
      initialData={masters}
      emitSchema={emitSchema}
    />
  )
}
