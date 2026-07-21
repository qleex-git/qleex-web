/**
 * Обогащение посадочной в ПЕРВИЧНОМ (серверном) HTML — и, что важнее, его
 * отсутствие во всех случаях, когда утверждать нечего.
 *
 * Парный к `ssrCatalog.test.tsx`: тот стережёт карточки мастеров, этот —
 * цифры над ними. Общий инвариант обоих: страница обязана рендериться
 * одинаково при живом и при мёртвом эндпоинте обогащения.
 */
import { describe, it, expect, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { SeoCatalogLanding } from '../SeoCatalogLanding'
import { cityCategoryFaq, otherServicesInCityLinks, usableSummary } from '../landingContent'
import { cityPrepositional } from '@/stores/city'
import type { LandingSummary } from '@/lib/api/landing-summary'
import type { MasterProfileSummary } from '@/types/api'

vi.mock('@/lib/analytics', () => ({ track: vi.fn(), trackEvent: vi.fn() }))

const CITY = { id: 'moscow', slug: 'moscow', name: 'Москва' }

const MASTERS = [
  { id: 'id-1', displayName: 'Анна Ноготкова', slug: 'anna-nogotkova', city: 'Москва', services: [] },
  { id: 'id-2', displayName: 'Борис Стрижкин', slug: 'boris-strizhkin', city: 'Москва', services: [] },
] as unknown as MasterProfileSummary[]

function summary(over: Partial<LandingSummary> = {}): LandingSummary {
  return {
    city: { id: 'moscow', name: 'Москва', slug: 'moscow' },
    category: { id: 'MANICURE', name: 'Ногти', order: 1 },
    masterCount: 12,
    serviceCount: 48,
    priceFromRubles: 1500,
    priceMedianRubles: 2400,
    avgRating: 4.8,
    reviewCount: 120,
    topServices: [
      { name: 'Маникюр с покрытием', masterCount: 9, priceFromRubles: 1500 },
      { name: 'Наращивание ногтей', masterCount: 4, priceFromRubles: null },
    ],
    completedBookingCount: 340,
    hasSupply: true,
    ...over,
  }
}

function ssr(node: React.ReactElement): string {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return renderToStaticMarkup(<QueryClientProvider client={qc}>{node}</QueryClientProvider>)
}

function landing({
  s,
  masters = MASTERS,
  emitSchema = true,
}: {
  s: LandingSummary | null
  masters?: MasterProfileSummary[] | null
  emitSchema?: boolean
}) {
  // Зеркалит `page.tsx`: один и тот же гейт питает и FAQ, и блоки.
  const enrichment = usableSummary(s, masters)
  return (
    <SeoCatalogLanding
      h1={`Ногти в ${cityPrepositional(CITY)}`}
      intro="Ногти в Москве с онлайн-записью."
      breadcrumb={[
        { name: 'Главная', url: '/' },
        { name: CITY.name, url: `/cities/${CITY.slug}` },
        { name: 'Ногти', url: `/${CITY.slug}/nails` },
      ]}
      related={[otherServicesInCityLinks(CITY, 'MANICURE')]}
      faq={cityCategoryFaq('Ногти', cityPrepositional(CITY), enrichment)}
      initialQuery={{ city: CITY.slug, category: 'MANICURE' }}
      initialData={masters}
      emitSchema={emitSchema}
      summary={enrichment}
      scope={{ citySlug: CITY.slug, category: 'MANICURE' }}
      labels={{ cityName: CITY.name, categoryLabel: 'Ногти' }}
      canonicalPath={`/${CITY.slug}/nails`}
    />
  )
}

/** Схемы содержат те же цифры — без вырезания «есть в HTML» ничего не значит. */
function stripJsonLd(html: string): string {
  return html.replace(/<script type="application\/ld\+json"[\s\S]*?<\/script>/g, '')
}

describe('обогащение в серверном HTML', () => {
  it('число мастеров и «от X ₽» видны в первичном HTML', () => {
    const html = stripJsonLd(ssr(landing({ s: summary() })))
    expect(html).toContain('data-testid="landing-facts"')
    expect(html).toContain('12 мастеров')
    expect(html).toContain('от 1 500 ₽')
    expect(html).toContain('рейтинг 4.8 — 120 отзывов')
  })

  it('под-услуги — краулябельные ссылки, сужающие каталог', () => {
    const html = stripJsonLd(ssr(landing({ s: summary() })))
    expect(html).toContain('data-testid="landing-subservices"')
    expect(html).toContain('Маникюр с покрытием')
    expect(html).toContain('city=moscow&amp;category=MANICURE')
  })

  it('цена под-услуги null → у этой ссылки нет ценника', () => {
    const html = stripJsonLd(ssr(landing({ s: summary() })))
    const chunk = html.slice(html.indexOf('Наращивание ногтей'))
    expect(chunk.slice(0, 200)).not.toContain('₽')
  })

  it('FAQ несёт реальные числа', () => {
    const html = stripJsonLd(ssr(landing({ s: summary() })))
    expect(html).toContain('медианная цена')
    expect(html).toContain('2 400 ₽')
  })
})

describe('деградация: обогащения нет — страница та же', () => {
  const BASE = stripJsonLd(ssr(landing({ s: null })))

  it('эндпоинт лёг (summary=null) — карточки, H1, крошки, FAQ на месте', () => {
    expect(BASE).toContain('Анна Ноготкова')
    expect(BASE).toContain('Ногти в Москве')
    expect(BASE).toContain('Частые вопросы')
    expect(BASE).toContain('Другие услуги в Москве')
  })

  it('эндпоинт лёг — ни одной цифры-обогащения и ни одного блока', () => {
    expect(BASE).not.toContain('data-testid="landing-facts"')
    expect(BASE).not.toContain('data-testid="landing-subservices"')
    expect(BASE).not.toContain('₽')
    expect(BASE).not.toContain('мастеров —')
  })

  it('нулевое предложение (hasSupply=false) — обогащения нет, но страница цела', () => {
    const html = stripJsonLd(
      ssr(
        landing({
          s: summary({
            hasSupply: false,
            masterCount: 0,
            priceFromRubles: null,
            priceMedianRubles: null,
            avgRating: null,
            reviewCount: 0,
            topServices: [],
          }),
        }),
      ),
    )
    expect(html).not.toContain('landing-facts')
    expect(html).not.toContain('₽')
    expect(html).toContain('Анна Ноготкова')
  })

  it('пустой список каталога — агрегат молчит, даже если утверждает предложение', () => {
    const html = ssr(landing({ s: summary(), masters: [] }))
    expect(html).toContain('data-testid="masters-empty"')
    expect(html).not.toContain('12 мастеров')
    expect(html).not.toContain('landing-subservices')
    expect(html).not.toContain('ld-landing-service')
  })

  it('каталог не пришёл (initialData=null) — обогащение тоже молчит', () => {
    const html = ssr(landing({ s: summary(), masters: null }))
    expect(html).not.toContain('landing-facts')
    expect(html).toContain('Ногти в Москве')
  })
})

describe('JSON-LD', () => {
  it('Service c AggregateOffer появляется и НЕ ломает соседние схемы', () => {
    const html = ssr(landing({ s: summary() }))
    expect(html).toContain('ld-landing-service')
    expect(html).toContain('AggregateOffer')
    expect(html).toContain('"lowPrice":1500')
    expect(html).toContain('"offerCount":48')
    expect(html).toContain('"priceCurrency":"RUB"')
    // регресс SSR-работы, которая только что приземлилась
    expect(html).toContain('ld-itemlist-masters')
    expect(html).toContain('ld-breadcrumb')
    expect(html).toContain('ld-faq')
  })

  it('НЕТ aggregateRating на посадочной, хотя рейтинг известен', () => {
    const html = ssr(landing({ s: summary() }))
    expect(html).not.toContain('AggregateRating')
  })

  it('цена неизвестна → узла Service нет вовсе (а не lowPrice:0)', () => {
    const html = ssr(landing({ s: summary({ priceFromRubles: null }) }))
    expect(html).not.toContain('ld-landing-service')
    expect(html).toContain('ld-itemlist-masters')
  })

  it('emitSchema=false — ни одного ld+json, но обогащение в HTML остаётся', () => {
    const html = ssr(landing({ s: summary(), emitSchema: false }))
    expect(html).not.toContain('application/ld+json')
    expect(html).toContain('12 мастеров')
  })
})
