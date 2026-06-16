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
import { FALLBACK_CITIES } from '@/stores/city'
import type { MasterProfileSummary } from '@/types/api'
import { SeoCatalogLanding } from '@/features/landing/SeoCatalogLanding'

export const revalidate = 3600

/** 12 категорий — prebuild + явный набор валидных параметров. */
export function generateStaticParams() {
  return CATEGORY_OPTIONS.map((c) => ({ slug: categoryToSlug(c.value) }))
}

export async function generateMetadata(
  { params }: { params: Promise<{ slug: string }> },
): Promise<Metadata> {
  const { slug } = await params
  const category = slugToCategory(slug)
  if (!category) return {} // notFound() в самом компоненте проставит 404
  const label = getCategoryLabel(category)
  const canonicalSlug = categoryToSlug(category)
  return {
    title: `${label} — мастера с онлайн-записью — Qleex`,
    description: `${label}: проверенные мастера красоты с онлайн-записью без звонков. Цены, отзывы, свободные слоты и запись за минуту.`,
    alternates: { canonical: `https://qleex.com/categories/${canonicalSlug}` },
  }
}

export default async function CategoryLandingPage(
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params
  const category = slugToCategory(slug)
  if (!category) notFound()

  const label = getCategoryLabel(category)
  const masters = await publicFetch<MasterProfileSummary[]>(
    `/masters?category=${category}`,
    { revalidate: 3600 },
  )
  const emitSchema = await isIndexableHost()

  // Перелинковка: эта же категория в популярных городах (город × категория).
  const cityLinks = FALLBACK_CITIES.filter((c) => c.isPopular).map((c) => ({
    name: `${label} — ${c.name}`,
    href: `/${c.slug}/${categoryToSlug(category)}`,
  }))

  // …и соседние категории (все услуги).
  const categoryLinks = CATEGORY_OPTIONS.filter((c) => c.value !== category).map((c) => ({
    name: c.label,
    href: `/categories/${categoryToSlug(c.value)}`,
  }))

  return (
    <SeoCatalogLanding
      h1={`${label} — запись к мастеру онлайн`}
      intro={`Найдите мастера по категории «${label.toLowerCase()}» с онлайн-записью: смотрите портфолио, цены и отзывы, выбирайте свободный слот и записывайтесь за минуту — без звонков.`}
      breadcrumb={[
        { name: 'Главная', url: '/' },
        { name: 'Услуги', url: '/categories' },
        { name: label, url: `/categories/${categoryToSlug(category)}` },
      ]}
      related={[
        { heading: `${label} по городам`, links: cityLinks },
        { heading: 'Другие услуги', links: categoryLinks },
      ]}
      faq={[
        {
          q: `Как записаться к мастеру по услуге «${label.toLowerCase()}»?`,
          a: 'Выберите мастера, нужную услугу и свободное время в его расписании — запись подтверждается онлайн, звонить не нужно.',
        },
        {
          q: 'Сколько стоит услуга?',
          a: `Цены указаны в карточке каждого мастера: у разных специалистов «${label.toLowerCase()}» стоит по-разному. Итоговую сумму вы видите до подтверждения записи.`,
        },
      ]}
      initialQuery={{ category }}
      initialData={masters}
      emitSchema={emitSchema}
    />
  )
}
