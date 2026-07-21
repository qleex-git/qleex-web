import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { fetchLandingData } from '@/lib/api/landing-cache'
import { isIndexableHost } from '@/lib/seo/host-gate'
import { categoryToSlug, slugToCategory, getCategoryLabel } from '@/lib/categories'
import { SeoCatalogLanding } from '@/features/landing/SeoCatalogLanding'
import {
  categoryByCityLinks,
  otherCategoryLinks,
  categoryFaq,
  usableSummary,
} from '@/features/landing/landingContent'

// Динамический рендер (как у /masters): publicFetch ходит no-store, а
// isIndexableHost читает headers() → ISR/static невозможны. generateStaticParams
// и route-level revalidate тут были бы no-op (+гоняли бы бэкенд на билде), поэтому
// их нет — страница рендерится on-demand и валидирует slug в рантайме.
//
// Кэшируется не рендер, а ДАННЫЕ: `fetchLandingData` (см. `@/lib/api/landing-cache`)
// заворачивает каталог + агрегат в `unstable_cache` с TTL и тегами. Ключ —
// область посадочной, поэтому `generateMetadata` и сам компонент читают ОДНУ
// запись: два обращения к бэкенду вместо четырёх, а на горячем ключе — ноль.

export async function generateMetadata(
  { params }: { params: Promise<{ slug: string }> },
): Promise<Metadata> {
  const { slug } = await params
  const category = slugToCategory(slug)
  if (!category) return { title: 'Страница не найдена — Qleex', robots: 'noindex, nofollow' }

  const label = getCategoryLabel(category)
  // Та же запись кэша, что и у компонента (ключ = область), поэтому лишнего
  // обращения к бэкенду нет.
  const { masters } = await fetchLandingData({ category })
  const empty = !masters || masters.length === 0

  return {
    title: `${label} — мастера с онлайн-записью — Qleex`,
    description: `${label}: проверенные мастера красоты с онлайн-записью без звонков. Цены, отзывы, свободные слоты и запись за минуту.`,
    alternates: { canonical: `https://qleex.com/categories/${categoryToSlug(category)}` },
    // Пустую категорию (нет предложения) не индексируем — пометка снимется
    // сама, как только появятся мастера.
    ...(empty && { robots: 'noindex' }),
  }
}

export default async function CategoryLandingPage(
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params
  const category = slugToCategory(slug)
  if (!category) notFound()

  const label = getCategoryLabel(category)
  // Каталог и агрегат внутри `fetchLandingData` идут ПАРАЛЛЕЛЬНО (обогащение не
  // должно удлинять TTFB) и не блокируют рендер: на любой ошибке — null.
  const { masters, summary } = await fetchLandingData({ category })
  // Тот же гейт, что и на остальных посадочных (`usableSummary`).
  const enrichment = usableSummary(summary, masters)
  const emitSchema = await isIndexableHost()

  return (
    <SeoCatalogLanding
      h1={`${label} — запись к мастеру онлайн`}
      summary={enrichment}
      scope={{ category }}
      labels={{ categoryLabel: label }}
      canonicalPath={`/categories/${categoryToSlug(category)}`}
      intro={`Найдите мастера по категории «${label.toLowerCase()}» с онлайн-записью: смотрите портфолио, цены и отзывы, выбирайте свободный слот и записывайтесь за минуту — без звонков.`}
      breadcrumb={[
        { name: 'Главная', url: '/' },
        { name: 'Услуги', url: '/categories' },
        { name: label, url: `/categories/${categoryToSlug(category)}` },
      ]}
      related={[categoryByCityLinks(category, label), otherCategoryLinks(category)]}
      faq={categoryFaq(label, enrichment)}
      initialQuery={{ category }}
      initialData={masters}
      emitSchema={emitSchema}
    />
  )
}
