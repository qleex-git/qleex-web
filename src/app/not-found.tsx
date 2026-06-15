import type { Metadata } from 'next'
import { headers } from 'next/headers'
import Link from 'next/link'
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
    <div className="flex min-h-[60dvh] flex-col items-center justify-center px-5 text-center">
      {/* Large 404 */}
      <div className="relative mb-4">
        <span className="font-display text-[100px] font-bold leading-none tracking-tight" style={{ background: 'linear-gradient(135deg, var(--raw-violet), var(--raw-gold))', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
          404
        </span>
      </div>

      <h1 className="font-display text-[22px] font-bold text-foreground">Страница не найдена</h1>
      <p className="mt-2 max-w-xs text-[14px] leading-relaxed text-text-secondary">
        Возможно, она была удалена или вы перешли по неверной ссылке
      </p>

      <div className="mt-6 flex gap-3">
        {isPanel ? (
          <Link
            href="/dashboard"
            className="flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-[14px] font-semibold text-white shadow-[0_2px_12px_rgba(var(--raw-violet-rgb),0.25)] transition-all hover:scale-[1.02] active:scale-[0.98]"
          >
            На дашборд
          </Link>
        ) : (
          <>
            <Link
              href="/masters"
              className="flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-[14px] font-semibold text-white shadow-[0_2px_12px_rgba(var(--raw-violet-rgb),0.25)] transition-all hover:scale-[1.02] active:scale-[0.98]"
            >
              Каталог мастеров
            </Link>
            <Link
              href="/"
              className="flex items-center gap-2 rounded-xl border border-border-interactive px-5 py-2.5 text-[14px] font-medium text-text-secondary transition-colors hover:bg-surface-tinted"
            >
              На главную
            </Link>
          </>
        )}
      </div>
    </div>
  )
}
