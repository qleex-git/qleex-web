import type { MasterProfile, Salon } from '@/types/api'

/**
 * JSON-LD (schema.org) билдеры — ЕДИНСТВЕННЫЙ источник structured data на сайте.
 *
 * Принципы (см. план SEO, Фаза 1):
 * - Чистые функции, возвращают plain objects. Никакого React/fetch внутри —
 *   данные передаёт вызывающий серверный компонент.
 * - Отсутствующие опциональные поля ОПУСКАЮТСЯ целиком (никаких `null`/`""`),
 *   иначе валидаторы Rich Results ругаются. Используем `compact()`.
 * - `aggregateRating` эмитится ТОЛЬКО при наличии реальных отзывов
 *   (`reviewCount > 0 && Number.isFinite(rating)`) — иначе ручная санкция Google.
 * - Экранирование пользовательского ввода НЕ здесь, а централизованно в
 *   `JsonLd.tsx` (один раз на сериализованной строке).
 */

export const SITE_URL = 'https://qleex.com'
const ORG_ID = `${SITE_URL}/#organization`
const WEBSITE_ID = `${SITE_URL}/#website`
const LOGO_URL = `${SITE_URL}/icons/icon-512x512.png`

// Соц-профили бренда — держать в синхроне с FooterSection.tsx.
const SAME_AS = ['https://t.me/qleex_com', 'https://instagram.com/qleex.com']
const CONTACT_EMAIL = 'hello@qleex.com'

export type JsonLdObject = Record<string, unknown>

/** Убрать ключи со значением undefined (рекурсивно по верхнему уровню массивов). */
function compact<T extends Record<string, unknown>>(obj: T): T {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue
    if (Array.isArray(v) && v.length === 0) continue
    out[k] = v
  }
  return out as T
}

function isPositiveFinite(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n) && n > 0
}

/** Абсолютный canonical мастера — зеркалит masterMetadata: slug → /m/{slug}, иначе /masters/{id}. */
export function masterCanonicalUrl(master: Pick<MasterProfile, 'slug' | 'id'>): string {
  return master.slug ? `${SITE_URL}/m/${master.slug}` : `${SITE_URL}/masters/${master.id}`
}

export function organizationSchema(): JsonLdObject {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': ORG_ID,
    name: 'Qleex',
    url: SITE_URL,
    logo: LOGO_URL,
    email: CONTACT_EMAIL,
    sameAs: SAME_AS,
  }
}

export function websiteSchema(): JsonLdObject {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': WEBSITE_ID,
    name: 'Qleex',
    url: SITE_URL,
    inLanguage: 'ru-RU',
    publisher: { '@id': ORG_ID },
    // БЕЗ potentialAction/SearchAction — sitelinks-searchbox отменён Google 21.11.2024.
  }
}

export function breadcrumbSchema(items: { name: string; url: string }[]): JsonLdObject {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: it.name,
      item: it.url.startsWith('http') ? it.url : `${SITE_URL}${it.url}`,
    })),
  }
}

/** ItemList для хабов (категории/города/салоны/каталог). */
export function itemListSchema(items: { name: string; url: string }[]): JsonLdObject {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    itemListElement: items.map((it, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: it.name,
      url: it.url.startsWith('http') ? it.url : `${SITE_URL}${it.url}`,
    })),
  }
}

/**
 * Мастер как `ProfessionalService` (подтип LocalBusiness — разблокирует
 * aggregateRating + makesOffer, в отличие от Person). Гео — только city-level
 * (точная геопозиция приватна).
 */
export function masterSchema(master: MasterProfile): JsonLdObject {
  const url = masterCanonicalUrl(master)

  const offers = (master.services ?? [])
    .filter((s) => s.active !== false)
    .map((s) =>
      compact({
        '@type': 'Offer',
        itemOffered: compact({ '@type': 'Service', name: s.title }),
        price: isPositiveFinite(s.price) ? s.price : undefined,
        priceCurrency: isPositiveFinite(s.price) ? 'RUB' : undefined,
      }),
    )

  const hasRating = master.reviewCount > 0 && isPositiveFinite(master.averageRating)

  return compact({
    '@context': 'https://schema.org',
    '@type': 'ProfessionalService',
    '@id': `${url}#business`,
    name: master.displayName,
    url,
    description: master.bio || undefined,
    image: master.avatarUrl || undefined,
    areaServed: master.city || undefined,
    address: master.city
      ? { '@type': 'PostalAddress', addressLocality: master.city, addressCountry: 'RU' }
      : undefined,
    makesOffer: offers.length > 0 ? offers : undefined,
    aggregateRating: hasRating
      ? {
          '@type': 'AggregateRating',
          ratingValue: master.averageRating,
          reviewCount: master.reviewCount,
          bestRating: 5,
          worstRating: 1,
        }
      : undefined,
    provider: { '@id': ORG_ID },
  })
}

/** Салон как `BeautySalon`. Точный адрес/гео — только при precisionLevel === 'EXACT'. */
export function salonSchema(salon: Salon): JsonLdObject {
  const url = `${SITE_URL}/salons/${salon.id}`
  const exact = salon.precisionLevel === 'EXACT'
  const hasRating = salon.reviewCount > 0 && isPositiveFinite(salon.avgRating)

  return compact({
    '@context': 'https://schema.org',
    '@type': 'BeautySalon',
    '@id': `${url}#business`,
    name: salon.name,
    url,
    description: salon.description || undefined,
    image: salon.logoUrl || undefined,
    address: salon.city
      ? compact({
          '@type': 'PostalAddress',
          streetAddress: exact && salon.address ? salon.address : undefined,
          addressLocality: salon.city,
          addressCountry: 'RU',
        })
      : undefined,
    geo:
      exact && isPositiveFinite(salon.latitude) && isPositiveFinite(salon.longitude)
        ? { '@type': 'GeoCoordinates', latitude: salon.latitude, longitude: salon.longitude }
        : undefined,
    aggregateRating: hasRating
      ? {
          '@type': 'AggregateRating',
          ratingValue: salon.avgRating,
          reviewCount: salon.reviewCount,
          bestRating: 5,
          worstRating: 1,
        }
      : undefined,
    provider: { '@id': ORG_ID },
  })
}

export function faqSchema(items: { q: string; a: string }[]): JsonLdObject {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((it) => ({
      '@type': 'Question',
      name: it.q,
      acceptedAnswer: { '@type': 'Answer', text: it.a },
    })),
  }
}
