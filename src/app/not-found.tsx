import type { Metadata } from 'next'
import { headers } from 'next/headers'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { getHostContext } from '@/lib/urls'

export const metadata: Metadata = {
  title: '404 — Страница не найдена',
  robots: { index: false, follow: false },
}

export default async function NotFound() {
  const h = await headers()
  const ctx = getHostContext(h)

  const isPanel = ctx === 'master' || ctx === 'admin' || ctx === 'support'

  return (
    <div className="flex flex-col items-center justify-center py-16 text-center gap-3">
      <p className="text-4xl font-bold">404</p>
      <p className="text-muted-foreground">Страница не найдена</p>
      <div className="flex gap-2">
        {isPanel ? (
          <Button variant="outline" asChild>
            <Link href="/dashboard">На дашборд</Link>
          </Button>
        ) : (
          <>
            <Button variant="outline" asChild>
              <Link href="/masters">Каталог мастеров</Link>
            </Button>
            <Button variant="ghost" asChild>
              <Link href="/">На главную</Link>
            </Button>
          </>
        )}
      </div>
    </div>
  )
}
