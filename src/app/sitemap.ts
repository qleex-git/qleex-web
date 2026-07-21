import type { MetadataRoute } from 'next'
import { publicFetch } from '@/lib/server/public-api'
import type { MasterProfileSummary, SalonListing } from '@/types/api'
import { CATEGORY_OPTIONS, categoryToSlug } from '@/lib/categories'
import { FALLBACK_CITIES } from '@/stores/city'

const CLIENT_BASE = 'https://qleex.com'

// Регенерация раз в час — publicFetch ходит no-store, поэтому ISR держим на
// уровне маршрута, а не через опцию fetch (она в publicFetch намеренно не
// прокидывается). Ограничивает нагрузку при всплесках обхода краулерами.
export const revalidate = 3600

/** Stable date — update manually when static page content changes significantly */
const LAST_UPDATED = new Date('2026-06-12')

type Entry = MetadataRoute.Sitemap[number]
type ChangeFreq = Entry['changeFrequency']

/**
 * Public, index-worthy static pages. Auth-gated areas (/profile, /bookings,
 * /settings, /master, /admin, /support) and transient flows (/auth) are
 * intentionally excluded — robots/noindex already keeps them out of the SERP.
 */
const STATIC_PATHS: Array<{ path: string; priority: number; changeFrequency: ChangeFreq }> = [
  { path: '', priority: 1.0, changeFrequency: 'weekly' },
  { path: '/masters', priority: 0.9, changeFrequency: 'daily' },
  { path: '/business', priority: 0.8, changeFrequency: 'monthly' },
  { path: '/categories', priority: 0.8, changeFrequency: 'weekly' },
  { path: '/cities', priority: 0.7, changeFrequency: 'weekly' },
  { path: '/salons', priority: 0.7, changeFrequency: 'daily' },
  // /reviews is DELIBERATELY not advertised (product decision 2026-07-21): the public
  // review showcase is built and the route still renders, but it stays dark until review
  // volume is sufficient. Do NOT "fix" this by uncommenting — a sitemap entry would push
  // crawlers at a page we are intentionally not promoting.
  // { path: '/reviews', priority: 0.5, changeFrequency: 'weekly' },
  { path: '/about', priority: 0.5, changeFrequency: 'monthly' },
  { path: '/help', priority: 0.4, changeFrequency: 'monthly' },
  { path: '/legal', priority: 0.3, changeFrequency: 'yearly' },
  { path: '/legal/refunds', priority: 0.2, changeFrequency: 'yearly' },
  { path: '/legal/cookies', priority: 0.2, changeFrequency: 'yearly' },
  { path: '/legal/dispute-procedure', priority: 0.2, changeFrequency: 'yearly' },
  { path: '/legal/ranking-policy', priority: 0.2, changeFrequency: 'yearly' },
]

/**
 * Canonical URL for a master — mirrors `masterMetadata` exactly so the sitemap
 * never advertises a non-canonical variant (slug → /m/{slug}, else /masters/{id}).
 */
function masterCanonical(m: MasterProfileSummary): string {
  return m.slug ? `${CLIENT_BASE}/m/${m.slug}` : `${CLIENT_BASE}/masters/${m.id}`
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticEntries: Entry[] = STATIC_PATHS.map((p) => ({
    url: `${CLIENT_BASE}${p.path}`,
    lastModified: LAST_UPDATED,
    changeFrequency: p.changeFrequency,
    priority: p.priority,
  }))

  // Dynamic master + salon profiles — the highest-value SEO surface. publicFetch
  // returns null on 404/5xx/timeout, so a backend hiccup degrades the sitemap
  // to the static pages instead of failing the whole /sitemap.xml route.
  const [masters, salons] = await Promise.all([
    publicFetch<MasterProfileSummary[]>('/masters'),
    publicFetch<SalonListing[]>('/salons'),
  ])

  const masterEntries: Entry[] = (masters ?? []).map((m) => ({
    url: masterCanonical(m),
    lastModified: m.lastActiveAt ? new Date(m.lastActiveAt) : LAST_UPDATED,
    changeFrequency: 'weekly',
    priority: m.featured ? 0.8 : 0.7,
  }))

  const salonEntries: Entry[] = (salons ?? []).map((s) => ({
    url: `${CLIENT_BASE}/salons/${s.id}`,
    lastModified: LAST_UPDATED,
    changeFrequency: 'weekly',
    priority: 0.6,
  }))

  // SEO-посадочные витрины (статически известны из таксономии/реестра городов —
  // фетч не нужен). Канон страниц зеркалится здесь один-в-один.
  // 1) Категория по всей России — /categories/<slug>.
  const categoryEntries: Entry[] = CATEGORY_OPTIONS.map((c) => ({
    url: `${CLIENT_BASE}/categories/${categoryToSlug(c.value)}`,
    changeFrequency: 'weekly',
    priority: 0.7,
  }))

  // 2) Город — /cities/<citySlug>.
  const cityEntries: Entry[] = FALLBACK_CITIES.map((city) => ({
    url: `${CLIENT_BASE}/cities/${city.slug}`,
    changeFrequency: 'weekly',
    priority: city.isPopular ? 0.7 : 0.6,
  }))

  // 3) Город × категория — /<citySlug>/<categorySlug>. Самый частотный класс
  // запросов («маникюр в москве»). В sitemap кладём только популярные города ×
  // все категории (≈156 URL): фокус на витринах с реальным спросом/предложением;
  // комбинации прочих городов индексируются через перелинковку, а не балластом
  // в sitemap. Прочие маршруты при этом доступны on-demand (ISR).
  const cityCategoryEntries: Entry[] = FALLBACK_CITIES.filter((c) => c.isPopular).flatMap((city) =>
    CATEGORY_OPTIONS.map((c) => ({
      url: `${CLIENT_BASE}/${city.slug}/${categoryToSlug(c.value)}`,
      changeFrequency: 'weekly' as ChangeFreq,
      priority: 0.6,
    })),
  )

  const all = [
    ...staticEntries,
    ...masterEntries,
    ...salonEntries,
    ...categoryEntries,
    ...cityEntries,
    ...cityCategoryEntries,
  ]
  // Лог объёма — ранний сигнал к переходу на sitemap-index при приближении к
  // лимиту 50k URL (Фаза 2). Не ломает выдачу, только наблюдаемость.
  console.info(
    `[sitemap] ${all.length} urls (static=${staticEntries.length}, masters=${masterEntries.length}, ` +
      `salons=${salonEntries.length}, categories=${categoryEntries.length}, cities=${cityEntries.length}, ` +
      `cityCategory=${cityCategoryEntries.length})`,
  )
  return all
}
