// Per-section not-found for the admin subdomain.
// Next.js wraps this with the ancestor `app/admin/layout.tsx`, so the layout's
// useEffect still fires and an unauthenticated user redirects to /auth instead
// of seeing a 404 wall. Authenticated users with a valid role see a themed
// 404 with a link back to the dashboard.

import Link from 'next/link'
import { ShieldAlert } from 'lucide-react'

export default function AdminNotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-5 text-center">
      <ShieldAlert size={56} className="mb-4 text-text-muted" aria-hidden="true" />
      <span className="font-display text-[80px] font-bold leading-none tracking-tight text-foreground">
        404
      </span>
      <h1 className="mt-3 font-display text-[20px] font-bold text-foreground">
        Страница не найдена
      </h1>
      <p className="mt-2 max-w-xs text-[14px] leading-relaxed text-text-secondary">
        Этой страницы нет в админ-панели или у вас нет доступа.
      </p>
      <Link
        href="/dashboard"
        className="mt-6 rounded-xl bg-foreground px-5 py-2.5 text-[14px] font-semibold text-background transition-colors hover:opacity-90"
      >
        На дашборд
      </Link>
    </div>
  )
}
