'use client'

// F20 — context-specific error boundary for /admin/**. The root error.tsx
// (src/app/error.tsx) catches anything that bubbles past this, but admin
// work has a different shape: ops want a "retry-and-continue" affordance
// without losing the surrounding navigation, plus Sentry tagged with
// `route_group=admin` so error volume bucketed by surface is meaningful.

import { useEffect } from 'react'
import Link from 'next/link'
import * as Sentry from '@sentry/nextjs'
import { RefreshCw, AlertTriangle } from 'lucide-react'
import { track } from '@/lib/analytics'

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') console.error('[admin] error boundary:', error)
    Sentry.captureException(error, {
      tags: { mechanism: 'next_error_tsx', route_group: 'admin' },
      extra: { digest: error.digest },
    })
    track('error_boundary', { digest: error.digest, route: 'admin' })
  }, [error])

  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center px-5 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50">
        <AlertTriangle size={28} className="text-amber-500" />
      </div>
      <h2 className="font-display text-[18px] font-semibold text-foreground">
        Ошибка в админке
      </h2>
      <p className="mt-1 max-w-sm text-[13px] text-text-muted">
        Что-то пошло не так. Попробуйте перезапустить операцию или вернуться к списку.
      </p>
      {error.digest && (
        <p className="mt-2 rounded-lg bg-surface-tinted px-2.5 py-1 font-mono text-[10px] text-text-muted">
          {error.digest}
        </p>
      )}
      <div className="mt-5 flex gap-2">
        <button
          onClick={reset}
          className="flex items-center gap-1.5 rounded-lg bg-foreground px-4 py-2 text-[13px] font-semibold text-background hover:bg-foreground/90"
        >
          <RefreshCw size={14} />
          Перезапустить
        </button>
        <Link
          href="/admin"
          className="flex items-center gap-1.5 rounded-lg border border-border-rest px-4 py-2 text-[13px] font-medium text-text-secondary hover:bg-surface-tinted"
        >
          К панели
        </Link>
      </div>
    </div>
  )
}
