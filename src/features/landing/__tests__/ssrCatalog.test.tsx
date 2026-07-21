/**
 * Регресс-тест на ГЛАВНЫЙ SEO-дефект посадочных: карточки мастеров обязаны
 * быть в ПЕРВИЧНОМ (серверном) HTML, а не появляться после гидрации.
 *
 * Проверяем именно серверный путь — `renderToStaticMarkup` (эффекты не
 * выполняются, ровно как в Node-рендере Next). До фикса `initialData`
 * попадал в кэш react-query из `useEffect`, поэтому здесь были бы скелетоны.
 */
import { describe, it, expect, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { SeoCatalogLanding } from '../SeoCatalogLanding'
import { cityFaq, servicesInCityLinks, otherCityLinks } from '../landingContent'
import { cityPrepositional } from '@/stores/city'
import type { MasterProfileSummary } from '@/types/api'

vi.mock('@/lib/analytics', () => ({ track: vi.fn(), trackEvent: vi.fn() }))

function master(over: Partial<MasterProfileSummary>): MasterProfileSummary {
  return {
    id: 'id-1',
    displayName: 'Мастер Один',
    slug: 'master-odin',
    city: 'Москва',
    services: [],
    ...over,
  } as unknown as MasterProfileSummary
}

const MASTERS = [
  master({ id: 'id-1', displayName: 'Анна Ноготкова', slug: 'anna-nogotkova' }),
  master({ id: 'id-2', displayName: 'Борис Стрижкин', slug: 'boris-strizhkin' }),
  master({ id: 'id-3', displayName: 'Вера Бровкина', slug: undefined }),
]

function ssr(node: React.ReactElement): string {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return renderToStaticMarkup(<QueryClientProvider client={qc}>{node}</QueryClientProvider>)
}

/**
 * Вырезает ld+json: имена мастеров есть и в схеме, поэтому без этого «есть в
 * HTML» проходило бы даже с несерверными карточками (проверено — тест был
 * зелёным на сломанном коде).
 */
function stripJsonLd(html: string): string {
  return html.replace(/<script type="application\/ld\+json"[\s\S]*?<\/script>/g, '')
}

function moscowLanding(masters: MasterProfileSummary[] | null, emitSchema = true) {
  const city = { id: 'moscow', slug: 'moscow', name: 'Москва' }
  return (
    <SeoCatalogLanding
      h1={`Мастера красоты в ${cityPrepositional(city)}`}
      intro="Запись к мастерам красоты в Москве онлайн."
      breadcrumb={[
        { name: 'Главная', url: '/' },
        { name: 'Города', url: '/cities' },
        { name: city.name, url: `/cities/${city.slug}` },
      ]}
      related={[servicesInCityLinks(city), otherCityLinks(city.id)]}
      faq={cityFaq(cityPrepositional(city))}
      initialQuery={{ city: city.slug }}
      initialData={masters}
      emitSchema={emitSchema}
    />
  )
}

describe('SSR посадочной страницы каталога', () => {
  it('имена мастеров есть в первичном HTML', () => {
    const html = stripJsonLd(ssr(moscowLanding(MASTERS)))
    expect(html).toContain('Анна Ноготкова')
    expect(html).toContain('Борис Стрижкин')
    expect(html).toContain('Вера Бровкина')
  })

  it('карточки отрендерены как карточки (не скелетоны)', () => {
    const html = ssr(moscowLanding(MASTERS))
    expect(html).toContain('data-testid="master-card-id-1"')
    expect(html).not.toContain('data-testid="masters-empty"')
  })

  it('в HTML есть КРАУЛЯЕМЫЕ ссылки на профили мастеров', () => {
    const html = stripJsonLd(ssr(moscowLanding(MASTERS)))
    expect(html).toContain('href="/m/anna-nogotkova?source=search"')
    expect(html).toContain('href="/m/boris-strizhkin?source=search"')
    // без slug — по id
    expect(html).toContain('href="/masters/id-3?source=search"')
  })

  it('обвязка (H1, хлебные крошки, FAQ, перелинковка) на месте', () => {
    const html = ssr(moscowLanding(MASTERS))
    expect(html).toContain('Мастера красоты в Москве')
    expect(html).toContain('Частые вопросы')
    expect(html).toContain('Другие города')
  })

  it('ItemList описывает МАСТЕРОВ, а не только перелинковку', () => {
    const html = ssr(moscowLanding(MASTERS))
    expect(html).toContain('ld-itemlist-masters')
    expect(html).toContain('https://qleex.com/m/anna-nogotkova')
    // мастер без slug адресуется по id
    expect(html).toContain('https://qleex.com/masters/id-3')
    // перелинковка сохранена отдельным блоком
    expect(html).toContain('ld-itemlist-related')
  })

  it('emitSchema=false (master/admin/staging-хост) — ни одного ld+json', () => {
    const html = ssr(moscowLanding(MASTERS, false))
    expect(html).not.toContain('application/ld+json')
    // …но карточки всё равно рендерятся — гейт только про схемы
    expect(html).toContain('Анна Ноготкова')
  })

  it('пустая выдача: рендерится пустое состояние, без ItemList мастеров', () => {
    const html = ssr(moscowLanding([]))
    expect(html).toContain('data-testid="masters-empty"')
    expect(html).not.toContain('ld-itemlist-masters')
  })

  it('initialData=null (бэкенд недоступен) — не падаем, показываем загрузку', () => {
    const html = ssr(moscowLanding(null))
    expect(html).toContain('Мастера красоты в Москве')
  })
})
