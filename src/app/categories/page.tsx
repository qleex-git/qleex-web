import Link from 'next/link'
import type { Metadata } from 'next'
import { CATEGORY_OPTIONS, categoryToSlug, CategoryIcon } from '@/lib/categories'
import { Card } from '@/components/ui/card'
import { JsonLd } from '@/components/seo/JsonLd'
import { breadcrumbSchema } from '@/lib/seo/schema'
import { isIndexableHost } from '@/lib/seo/host-gate'

export const revalidate = 3600

export const metadata: Metadata = {
  title: 'Услуги красоты — Qleex',
  description:
    'Все услуги красоты с онлайн-записью: маникюр, педикюр, стрижки, окрашивание, ' +
    'макияж, брови, ресницы, косметология, массаж и депиляция.',
  alternates: { canonical: 'https://qleex.com/categories' },
}

export default async function CategoriesPage() {
  const emitSchema = await isIndexableHost()

  return (
    <div className="mx-auto max-w-5xl px-5 py-10 sm:px-8">
      {emitSchema && (
        <JsonLd
          id="schema-categories"
          data={breadcrumbSchema([
            { name: 'Главная', url: '/' },
            { name: 'Услуги', url: '/categories' },
          ])}
        />
      )}

      <h1 className="text-2xl font-semibold sm:text-3xl">Услуги красоты</h1>
      <p className="mt-2 max-w-2xl text-text-secondary">
        Выберите категорию, чтобы найти мастера с онлайн-записью — без звонков и ожидания.
      </p>

      <ul className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {CATEGORY_OPTIONS.map((c) => (
          <li key={c.value}>
            <Card
              asChild
              variant="flat"
              padding="none"
              className="flex-row min-w-0 items-center gap-3 border-border-interactive px-4 py-4 transition-[color,border-color,transform] hover:border-border-focus hover:text-primary active:scale-[0.98]"
            >
              <Link href={`/categories/${categoryToSlug(c.value)}`}>
              <CategoryIcon category={c.value} size={22} className="shrink-0 text-primary" />
              <span className="min-w-0 truncate text-sm font-medium">{c.label}</span>
              </Link>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  )
}
