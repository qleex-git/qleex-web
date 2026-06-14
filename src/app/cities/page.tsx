import Link from 'next/link'
import type { Metadata } from 'next'
import { FALLBACK_CITIES } from '@/stores/city'
import { JsonLd } from '@/components/seo/JsonLd'
import { breadcrumbSchema } from '@/lib/seo/schema'
import { isIndexableHost } from '@/lib/seo/host-gate'

export const revalidate = 3600

export const metadata: Metadata = {
  title: 'Города — запись к мастерам красоты — Qleex',
  description:
    'Мастера красоты с онлайн-записью в вашем городе: Москва, Санкт-Петербург, ' +
    'Екатеринбург, Казань, Новосибирск и другие города России.',
  alternates: { canonical: 'https://qleex.com/cities' },
}

// Популярные города выводим первыми, остальные — следом (оба алфавитно-стабильны
// по исходному порядку реестра).
const POPULAR = FALLBACK_CITIES.filter((c) => c.isPopular)
const OTHER = FALLBACK_CITIES.filter((c) => !c.isPopular)

export default async function CitiesPage() {
  const emitSchema = await isIndexableHost()

  return (
    <div className="mx-auto max-w-5xl px-5 py-10 sm:px-8">
      {emitSchema && (
        <JsonLd
          id="schema-cities"
          data={breadcrumbSchema([
            { name: 'Главная', url: '/' },
            { name: 'Города', url: '/cities' },
          ])}
        />
      )}

      <h1 className="text-2xl font-semibold sm:text-3xl">Города</h1>
      <p className="mt-2 max-w-2xl text-text-secondary">
        Выберите город, чтобы посмотреть мастеров красоты с онлайн-записью рядом с вами.
      </p>

      {POPULAR.length > 0 && (
        <>
          <h2 className="mt-8 text-sm font-semibold text-text-secondary">Популярные города</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {POPULAR.map((city) => (
              <li key={city.id}>
                <Link
                  href={`/masters?city=${city.slug}`}
                  className="inline-flex min-h-[var(--tap)] items-center rounded-full border border-border-interactive bg-white px-4 py-2 text-sm font-medium transition-[color,border-color,transform] hover:border-border-focus hover:text-primary active:scale-[0.97]"
                >
                  {city.name}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      {OTHER.length > 0 && (
        <>
          <h2 className="mt-8 text-sm font-semibold text-text-secondary">Другие города</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {OTHER.map((city) => (
              <li key={city.id}>
                <Link
                  href={`/masters?city=${city.slug}`}
                  className="inline-flex min-h-[var(--tap)] items-center rounded-full border border-border-interactive bg-white px-4 py-2 text-sm text-text-secondary transition-[color,border-color,transform] hover:border-border-focus hover:text-primary active:scale-[0.97]"
                >
                  {city.name}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
