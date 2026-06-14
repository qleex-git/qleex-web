import type { Metadata } from 'next'
import { JsonLd } from '@/components/seo/JsonLd'
import { faqSchema, breadcrumbSchema } from '@/lib/seo/schema'
import { isIndexableHost } from '@/lib/seo/host-gate'
import { BusinessLanding, BUSINESS_FAQ } from '@/features/business/BusinessLanding'

export const revalidate = 3600

export const metadata: Metadata = {
  title: 'Онлайн-запись для мастеров красоты — Qleex',
  description:
    'Бесплатная онлайн-запись для мастеров: клиенты бронируют сами, авто-напоминания, ' +
    'профиль в каталоге и аналитика. Ведите запись клиентов онлайн — без таблиц и звонков.',
  alternates: { canonical: 'https://qleex.com/business' },
  openGraph: {
    type: 'website',
    url: 'https://qleex.com/business',
    title: 'Онлайн-запись для мастеров красоты — Qleex',
    description:
      'Клиенты записываются сами, авто-напоминания, профиль в каталоге. ' +
      'Создайте профиль за 5 минут — бесплатно.',
    // og:image наследуется от app/opengraph-image.tsx (file-convention 1200×630).
  },
  twitter: { card: 'summary_large_image' },
}

export default async function BusinessPage() {
  // JSON-LD только на индексируемом хосте (mirror noindex) — как остальные хабы.
  const emitSchema = await isIndexableHost()

  return (
    <>
      {emitSchema && (
        <JsonLd
          id="schema-business"
          data={[
            faqSchema(BUSINESS_FAQ.map((it) => ({ q: it.q, a: it.a }))),
            breadcrumbSchema([
              { name: 'Главная', url: '/' },
              { name: 'Для мастеров', url: '/business' },
            ]),
          ]}
        />
      )}
      <BusinessLanding />
    </>
  )
}
