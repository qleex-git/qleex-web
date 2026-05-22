// Per-section not-found for the support subdomain — wrapped by app/support/layout.tsx,
// so unauthenticated users redirect to /auth via the layout effect.

import Link from 'next/link'
import { HelpCircle } from 'lucide-react'

export default function SupportNotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-5 text-center">
      <HelpCircle size={56} className="mb-4 text-text-muted" aria-hidden="true" />
      <span className="font-mono text-[80px] font-semibold leading-none tracking-tight text-primary">
        404
      </span>
      <h1 className="mt-3 font-display text-[20px] font-bold text-foreground">
        Страница не найдена
      </h1>
      <p className="mt-2 max-w-xs text-[14px] leading-relaxed text-text-secondary">
        Этой страницы нет в панели поддержки.
      </p>
      <Link
        href="/dashboard"
        className="mt-6 rounded-xl bg-primary px-5 py-2.5 text-[14px] font-semibold text-white transition-colors hover:opacity-90"
      >
        На дашборд
      </Link>
    </div>
  )
}
