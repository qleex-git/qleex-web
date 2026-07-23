import Link from 'next/link'
import { MastersCatalogPage, type InitialQuery } from '@/features/masters/MastersCatalogPage'
import type { MasterProfileSummary } from '@/types/api'
import type { LandingScope, LandingSummary } from '@/lib/api/landing-summary'
import { JsonLd } from '@/components/seo/JsonLd'
import { Card } from '@/components/ui/card'
import {
  breadcrumbSchema,
  faqSchema,
  itemListSchema,
  landingServiceSchema,
  type JsonLdObject,
} from '@/lib/seo/schema'
import { formatRubles, landingFacts, subServiceLinks } from './landingContent'

/**
 * ЕДИНЫЙ каркас SEO-посадочных страниц каталога (`/categories/<slug>`,
 * `/cities/<citySlug>`, `/<citySlug>/<categorySlug>`). Над живым каталогом
 * (`MastersCatalogPage` — те же карточки/фильтры/карта, что и на `/masters`)
 * добавляет индексируемую обвязку: H1, вводный текст, перелинковку и FAQ.
 *
 * Что видит краулер: ВСЮ страницу целиком, включая карточки мастеров.
 * `MastersCatalogPage` остаётся клиентским компонентом (фильтры, сортировка,
 * карта, шит записи, избранное живут там же), но Next рендерит клиентские
 * компоненты и на сервере, а `initialData` теперь попадает в кэш react-query
 * СИНХРОННО (`resolveSsrSeed` → `useMastersList({ initialData })`), а не в
 * `useEffect`. Поэтому первый HTML содержит имена мастеров, ссылки на их
 * профили и цены. Регресс ловится `__tests__/ssrCatalog.test.tsx`.
 *
 * JSON-LD (BreadcrumbList + ItemList мастеров + ItemList перелинковки +
 * FAQPage) эмитим ТОЛЬКО на публичном клиентском хосте (`emitSchema`) —
 * гейт считает страница.
 */

/** Сколько мастеров попадает в ItemList — крыша на размер ld+json. */
const MASTERS_IN_SCHEMA = 30

export interface RelatedGroup {
  heading: string
  links: { name: string; href: string }[]
}

interface Props {
  h1: string
  /** Вводный абзац (1–2 предложения с ключевым запросом) — виден пользователю и краулеру. */
  intro: React.ReactNode
  breadcrumb: { name: string; url: string }[]
  related?: RelatedGroup[]
  faq?: { q: string; a: string }[]
  initialQuery: InitialQuery
  initialData: MasterProfileSummary[] | null
  emitSchema: boolean
  /**
   * Агрегат посадочной (`/public/landings/summary`). `null` — эндпоинт лёг,
   * ответил 404/400 или отдал невалидное тело: страница обязана выглядеть
   * ровно как до обогащения.
   */
  summary?: LandingSummary | null
  /** Координаты посадочной — из них строятся ссылки под-услуг. */
  scope?: LandingScope
  /** Человеческие подписи для JSON-LD (`Service.name` / `areaServed`). */
  labels?: { cityName?: string; categoryLabel?: string }
  /** Canonical посадочной — `Service.url` в JSON-LD. */
  canonicalPath?: string
}

export function SeoCatalogLanding({
  h1,
  intro,
  breadcrumb,
  related,
  faq,
  initialQuery,
  initialData,
  emitSchema,
  summary,
  scope,
  labels,
  canonicalPath,
}: Props) {
  // Группы перелинковки без ссылок не рендерим (пустой <h2>+<ul>) и не кладём в
  // ItemList — защита от вырожденных входных данных.
  const relatedGroups = (related ?? []).filter((g) => g.links.length > 0)

  // ── Обогащение: гейт «цифра не должна спорить со списком» ────────
  //
  // Агрегат и каталог считаются РАЗНЫМИ запросами (см. комментарий в
  // `LandingAggregateRepository`: предикат видимости обязан совпадать). Даже
  // при совпадающем предикате остаётся окно, когда список пуст или не пришёл
  // вовсе (бэкенд лёг → `initialData === null` → рендерится загрузка), а
  // агрегат при этом закэширован и утверждает «12 мастеров». Показать цифру
  // над пустотой хуже, чем не показать её вовсе, поэтому обогащение живёт
  // ТОЛЬКО поверх непустого серверного списка.
  const listHasMasters = !!initialData && initialData.length > 0
  // `labels` идут в плашки не для красоты: они НАЗЫВАЮТ область, к которой
  // относится цифра («Ногти в Москве: 12 мастеров»). Без них плашка читалась
  // бы как подпись к списку под ней — и врала бы после первого же фильтра.
  const facts = listHasMasters ? landingFacts(summary, labels) : []
  const subServices = listHasMasters ? subServiceLinks(summary, scope ?? {}) : []

  // Каждую схему эмитим ОТДЕЛЬНЫМ <script> (а не одним массивом): разные типы
  // в одном application/ld+json массиве часть валидаторов/краулеров (в т.ч.
  // Яндекс по FAQ) разбирает ненадёжно. Отдельные блоки — самый совместимый формат.
  const schemas: { id: string; data: JsonLdObject }[] = []
  if (emitSchema) {
    schemas.push({ id: 'ld-breadcrumb', data: breadcrumbSchema(breadcrumb) })

    // ГЛАВНЫЙ список страницы — сами мастера. Раньше единственный ItemList
    // описывал блок перелинковки, то есть структурированные данные говорили
    // не о том, что на странице: карточек в HTML не было вовсе. Теперь они
    // есть — и схема описывает их (первые MASTERS_IN_SCHEMA, чтобы не раздувать
    // ld+json на многосотенной выдаче; порядок совпадает с порядком рендера).
    if (initialData && initialData.length > 0) {
      schemas.push({
        id: 'ld-itemlist-masters',
        data: itemListSchema(
          initialData.slice(0, MASTERS_IN_SCHEMA).map((m) => ({
            name: m.displayName,
            url: m.slug ? `/m/${m.slug}` : `/masters/${m.id}`,
          })),
        ),
      })
    }

    const relatedLinks = relatedGroups.flatMap((g) => g.links)
    if (relatedLinks.length > 0) {
      schemas.push({
        id: 'ld-itemlist-related',
        data: itemListSchema(relatedLinks.map((l) => ({ name: l.name, url: l.href }))),
      })
    }
    // Услуга посадочной с ЦЕНОВЫМ диапазоном — единственное, что агрегат
    // добавляет к структурированным данным честно. Гейты: список непустой
    // (та же защита от расхождения), предложение есть, минимальная цена
    // ИЗВЕСТНА (без `lowPrice` узел пустой) и есть canonical, на который его
    // повесить. Рейтинг сюда НЕ едет — обоснование в `landingServiceSchema`.
    if (listHasMasters && summary?.hasSupply && summary.priceFromRubles != null && canonicalPath) {
      schemas.push({
        id: 'ld-landing-service',
        data: landingServiceSchema({
          name: h1,
          url: canonicalPath,
          lowPrice: summary.priceFromRubles,
          offerCount: summary.serviceCount,
          areaServed: labels?.cityName,
          serviceType: labels?.categoryLabel,
        }),
      })
    }

    if (faq && faq.length > 0) schemas.push({ id: 'ld-faq', data: faqSchema(faq) })
  }

  return (
    <>
      {schemas.map((s) => (
        <JsonLd key={s.id} id={s.id} data={s.data} />
      ))}

      <header className="mx-auto max-w-5xl px-5 pt-8 sm:px-8">
        {/* Хлебные крошки — навигация + повтор сигнала breadcrumb-схемы для пользователя. */}
        <nav aria-label="Хлебные крошки" className="mb-3 text-xs text-text-secondary">
          <ol className="flex flex-wrap items-center gap-1">
            {breadcrumb.map((b, i) => (
              <li key={b.url} className="flex items-center gap-1">
                {i > 0 && <span aria-hidden>/</span>}
                {i < breadcrumb.length - 1 ? (
                  <Link href={b.url} className="hover:text-primary">{b.name}</Link>
                ) : (
                  <span className="text-text-primary">{b.name}</span>
                )}
              </li>
            ))}
          </ol>
        </nav>

        <h1 className="text-2xl font-semibold sm:text-3xl">{h1}</h1>
        <p className="mt-2 max-w-2xl text-text-secondary">{intro}</p>

        {/* Факты посадочной: реальные числа рядом с H1 — про ОБЛАСТЬ (город ×
            услуга), а не про то, что сейчас в списке. Живой счётчик выдачи
            живёт ниже, в тулбаре каталога (`CatalogResultsToolbar`), и меняется
            вместе с фильтрами; эти плашки — нет, они и не должны. Пустой
            массив — штатное состояние (нет предложения / агрегат недоступен),
            тогда блока нет вовсе: ни «0 мастеров», ни «от 0 ₽». */}
        {facts.length > 0 && (
          <ul data-testid="landing-facts" className="mt-3 flex flex-wrap gap-2 text-sm">
            {facts.map((fact) => (
              <li
                key={fact}
                className="whitespace-nowrap rounded-full bg-surface-tinted px-3 py-1 text-text-secondary"
              >
                {fact}
              </li>
            ))}
          </ul>
        )}

        {/* Под-услуги внутри категории — конкретика запроса («маникюр с
            покрытием»), которой на посадочной не хватало, и одновременно
            сужение каталога. Цена — только когда она известна. */}
        {subServices.length > 0 && (
          <nav aria-labelledby="landing-subservices-heading" className="mt-6">
            <h2 id="landing-subservices-heading" className="text-sm font-semibold text-text-secondary">
              Что записывают чаще всего
            </h2>
            <ul data-testid="landing-subservices" className="mt-3 flex flex-wrap gap-2">
              {subServices.map((s) => (
                <li key={s.name}>
                  <Link
                    href={s.href}
                    className="inline-flex min-h-[var(--tap)] items-center gap-2 rounded-full border border-border-interactive bg-card px-4 py-2 text-sm font-medium transition-[color,border-color,transform] hover:border-border-focus hover:text-primary active:scale-[0.97]"
                  >
                    {s.name}
                    {s.priceFromRubles != null && (
                      <span className="whitespace-nowrap text-text-secondary">
                        от {formatRubles(s.priceFromRubles)}
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </header>

      <MastersCatalogPage initialQuery={initialQuery} initialData={initialData} embedded />

      {(relatedGroups.length || faq?.length) ? (
        <section className="mx-auto max-w-5xl px-5 pb-12 sm:px-8">
          {relatedGroups.map((group) => (
            <div key={group.heading} className="mt-10">
              <h2 className="text-sm font-semibold text-text-secondary">{group.heading}</h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {group.links.map((l) => (
                  <li key={l.href}>
                    <Link
                      href={l.href}
                      className="inline-flex min-h-[var(--tap)] items-center rounded-full border border-border-interactive bg-card px-4 py-2 text-sm font-medium transition-[color,border-color,transform] hover:border-border-focus hover:text-primary active:scale-[0.97]"
                    >
                      {l.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          {faq && faq.length > 0 && (
            <div className="mt-12">
              <h2 className="text-xl font-semibold">Частые вопросы</h2>
              <dl className="mt-4 space-y-4">
                {faq.map((item) => (
                  <Card key={item.q} variant="flat" padding="sm" className="border-border-interactive">
                    <dt className="font-medium">{item.q}</dt>
                    <dd className="mt-1 text-sm text-text-secondary">{item.a}</dd>
                  </Card>
                ))}
              </dl>
            </div>
          )}
        </section>
      ) : null}
    </>
  )
}
