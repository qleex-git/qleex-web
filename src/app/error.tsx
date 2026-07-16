'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { RefreshCw, Home, AlertTriangle } from 'lucide-react'
import * as Sentry from '@sentry/nextjs'
import { track } from '@/lib/analytics'

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') console.error(error)
    // F9 — Sentry capture for the root error.tsx boundary. The `track()`
    // call records the analytics event for first-party correlation; Sentry
    // captures the stacktrace + Next.js digest tag so render-time crashes
    // group correctly in the dashboard.
    Sentry.captureException(error, {
      tags: { mechanism: 'next_error_tsx', route: 'root' },
      extra: { digest: error.digest },
    })
    track('error_boundary', { digest: error.digest, route: 'root' })
  }, [error])

  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center px-5 text-center">
      <div className="relative mb-6">
        <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-state-error/10">
          <AlertTriangle size={36} className="text-red-400" />
        </div>
        <div className="absolute -bottom-1 -right-1 h-5 w-5 rounded-full bg-red-100 ring-4 ring-surface-base" />
      </div>

      <h1 className="font-display text-[22px] font-bold text-foreground">Что-то пошло не так</h1>
      <p className="mt-2 max-w-xs text-[14px] leading-relaxed text-text-secondary">
        Произошла непредвиденная ошибка. Попробуйте обновить страницу или вернитесь на главную
      </p>

      {error.digest && (
        <p className="mt-3 rounded-lg bg-surface-tinted px-3 py-1.5 font-mono text-[11px] text-text-muted">
          {error.digest}
        </p>
      )}

      <div className="mt-6 flex gap-3">
        <button
          onClick={reset}
          className="flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-[14px] font-semibold text-white shadow-[0_2px_12px_rgba(var(--raw-violet-rgb),0.25)] transition-all hover:scale-[1.02] active:scale-[0.98]"
        >
          <RefreshCw size={15} />
          Попробовать снова
        </button>
        <Link
          href="/"
          className="flex items-center gap-2 rounded-xl border border-border-interactive px-5 py-2.5 text-[14px] font-medium text-text-secondary transition-colors hover:bg-surface-tinted"
        >
          <Home size={15} />
          На главную
        </Link>
      </div>
    </div>
  )
}
