import Link from 'next/link'
import type { Metadata } from 'next'
import { publicFetch } from '@/lib/server/public-api'
import type { SalonListing } from '@/types/api'
import { JsonLd } from '@/components/seo/JsonLd'
import { breadcrumbSchema, itemListSchema, SITE_URL } from '@/lib/seo/schema'
import { isIndexableHost } from '@/lib/seo/host-gate'

export const revalidate = 3600

export const metadata: Metadata = {
  title: 'Салоны красоты — Qleex',
  description:
    'Каталог салонов красоты с онлайн-записью: услуги, мастера, рейтинги и отзывы. ' +
    'Запишитесь в салон рядом с вами без звонков.',
  alternates: { canonical: 'https://qleex.com/salons' },
}

export default async function SalonsIndexPage() {
  const salons = (await publicFetch<SalonListing[]>('/salons')) ?? []
  const emitSchema = await isIndexableHost()

  return (
    <div className="mx-auto max-w-5xl px-5 py-10 sm:px-8">
      {emitSchema && (
        <JsonLd
          id="schema-salons"
          data={[
            breadcrumbSchema([
              { name: 'Главная', url: '/' },
              { name: 'Салоны', url: '/salons' },
            ]),
            // Карточки салонов — индексируемые URL, поэтому ItemList уместен.
            ...(salons.length > 0
              ? [
                  itemListSchema(
                    salons.map((s) => ({ name: s.name, url: `${SITE_URL}/salons/${s.id}` })),
                  ),
                ]
              : []),
          ]}
        />
      )}

      <h1 className="text-2xl font-semibold sm:text-3xl">Салоны красоты</h1>
      <p className="mt-2 max-w-2xl text-text-secondary">
        Салоны с онлайн-записью: выберите услугу, мастера и удобное время.
      </p>

      {salons.length === 0 ? (
        <p className="mt-8 text-text-secondary">
          Скоро здесь появятся салоны.{' '}
          <Link href="/masters" className="text-primary hover:underline">
            Пока посмотрите мастеров
          </Link>
          .
        </p>
      ) : (
        <ul className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {salons.map((s) => (
            <li key={s.id}>
              <Link
                href={`/salons/${s.id}`}
                className="block rounded-2xl border border-border-interactive bg-white px-4 py-4 transition-colors hover:border-border-focus"
              >
                <span className="block text-sm font-semibold">{s.name}</span>
                <span className="mt-1 block text-xs text-text-secondary">
                  {[s.city, s.masterCount ? `${s.masterCount} мастеров` : null]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
                {s.reviewCount > 0 && s.avgRating != null && (
                  <span className="mt-1 block text-xs text-text-secondary">
                    ★ {s.avgRating.toFixed(1)} ({s.reviewCount})
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
