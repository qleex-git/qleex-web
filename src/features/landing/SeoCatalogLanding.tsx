import Link from 'next/link'
import { MastersCatalogPage, type InitialQuery } from '@/features/masters/MastersCatalogPage'
import type { MasterProfileSummary } from '@/types/api'
import { JsonLd } from '@/components/seo/JsonLd'
import { breadcrumbSchema, faqSchema, itemListSchema, type JsonLdObject } from '@/lib/seo/schema'

/**
 * ЕДИНЫЙ каркас SEO-посадочных страниц каталога (`/categories/<slug>`,
 * `/cities/<citySlug>`, `/<citySlug>/<categorySlug>`). Над живым каталогом
 * (`MastersCatalogPage` — те же карточки/фильтры/карта, что и на `/masters`)
 * добавляет индексируемую обвязку: H1, вводный текст, перелинковку и FAQ.
 *
 * Что видит краулер: серверно-отрендеренную текстовую обвязку (H1, intro,
 * breadcrumbs, FAQ, JSON-LD ниже) — она в исходном HTML. Сами карточки каталога
 * `MastersCatalogPage` — клиентский компонент: `initialData` потребляется через
 * useEffect (гидрация на клиенте), карточки в первичном HTML НЕ присутствуют.
 * Настоящий SSR карточек — отдельная задача.
 *
 * JSON-LD (BreadcrumbList + ItemList перелинковки + FAQPage) эмитим ТОЛЬКО на
 * публичном клиентском хосте (`emitSchema`) — гейт считает страница.
 */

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
}: Props) {
  // Группы перелинковки без ссылок не рендерим (пустой <h2>+<ul>) и не кладём в
  // ItemList — защита от вырожденных входных данных.
  const relatedGroups = (related ?? []).filter((g) => g.links.length > 0)

  // Каждую схему эмитим ОТДЕЛЬНЫМ <script> (а не одним массивом): разные типы
  // в одном application/ld+json массиве часть валидаторов/краулеров (в т.ч.
  // Яндекс по FAQ) разбирает ненадёжно. Отдельные блоки — самый совместимый формат.
  const schemas: { id: string; data: JsonLdObject }[] = []
  if (emitSchema) {
    schemas.push({ id: 'ld-breadcrumb', data: breadcrumbSchema(breadcrumb) })
    const relatedLinks = relatedGroups.flatMap((g) => g.links)
    if (relatedLinks.length > 0) {
      schemas.push({
        id: 'ld-itemlist',
        data: itemListSchema(relatedLinks.map((l) => ({ name: l.name, url: l.href }))),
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
              <h2 className="text-lg font-semibold">Частые вопросы</h2>
              <dl className="mt-4 space-y-4">
                {faq.map((item) => (
                  <div key={item.q} className="rounded-2xl border border-border-interactive bg-card p-4">
                    <dt className="font-medium">{item.q}</dt>
                    <dd className="mt-1 text-sm text-text-secondary">{item.a}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </section>
      ) : null}
    </>
  )
}
