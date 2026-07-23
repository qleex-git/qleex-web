import Link from 'next/link'
import { Card } from '@/components/ui/card'
import type { Metadata } from 'next'
import { publicFetch } from '@/lib/server/public-api'
import type { SalonListing } from '@/types/api'
import { JsonLd } from '@/components/seo/JsonLd'
import { breadcrumbSchema, itemListSchema, SITE_URL } from '@/lib/seo/schema'
import { isIndexableHost } from '@/lib/seo/host-gate'

// Динамический рендер: publicFetch ходит no-store, а isIndexableHost читает
// headers() → ISR/static невозможны. Route-level `revalidate` тут был бы
// no-op (no-store форсит dynamic), поэтому его нет — зеркалит /categories,
// /cities и /[citySlug]/[categorySlug].

function pluralMasters(n: number): string {
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return 'мастер'
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return 'мастера'
  return 'мастеров'
}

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
              <Card
                asChild
                variant="flat"
                padding="none"
                className="block border-border-interactive px-4 py-4 transition-colors hover:border-border-focus"
              >
                <Link href={`/salons/${s.id}`}>
                <span className="block text-sm font-semibold">{s.name}</span>
                <span className="mt-1 block text-xs text-text-secondary">
                  {[s.city, s.masterCount ? `${s.masterCount} ${pluralMasters(s.masterCount)}` : null]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
                {s.reviewCount > 0 && s.avgRating != null && (
                  <span className="mt-1 block text-xs text-text-secondary">
                    ★ {s.avgRating.toFixed(1)} ({s.reviewCount})
                  </span>
                )}
                </Link>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
