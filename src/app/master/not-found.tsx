// Per-section not-found for the master subdomain — wrapped by app/master/layout.tsx,
// so unauthenticated users redirect to /auth via the layout effect.

import Link from 'next/link'
import { Compass } from 'lucide-react'

export default function MasterNotFound() {
  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center px-5 text-center">
      <Compass size={56} className="mb-4 text-text-muted" aria-hidden="true" />
      <span className="font-display text-[80px] font-bold leading-none tracking-tight" style={{ background: 'linear-gradient(135deg, var(--raw-violet), var(--raw-gold))', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
        404
      </span>
      <h1 className="mt-3 font-display text-[20px] font-bold text-foreground">
        Страница не найдена
      </h1>
      <p className="mt-2 max-w-xs text-[14px] leading-relaxed text-text-secondary">
        Этой страницы нет в кабинете мастера.
      </p>
      <Link
        href="/dashboard"
        className="mt-6 rounded-xl bg-primary px-5 py-2.5 text-[14px] font-semibold text-white shadow-[0_2px_12px_rgba(var(--raw-violet-rgb),0.25)] transition-transform hover:scale-[1.02] active:scale-[0.98]"
      >
        На дашборд
      </Link>
    </div>
  )
}
