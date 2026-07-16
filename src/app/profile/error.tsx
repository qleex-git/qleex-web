'use client'

// F20 — context-specific error boundary for /profile/**. Keeps the user
// inside the profile section on a soft retry rather than punting them to
// the root error page, which would surface a generic "что-то пошло не так"
// and lose their context.

import { useEffect } from 'react'
import Link from 'next/link'
import * as Sentry from '@sentry/nextjs'
import { RefreshCw, AlertTriangle } from 'lucide-react'
import { track } from '@/lib/analytics'

export default function ProfileError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') console.error('[profile] error boundary:', error)
    Sentry.captureException(error, {
      tags: { mechanism: 'next_error_tsx', route_group: 'profile' },
      extra: { digest: error.digest },
    })
    track('error_boundary', { digest: error.digest, route: 'profile' })
  }, [error])

  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center px-5 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-state-error/10">
        <AlertTriangle size={28} className="text-state-error" />
      </div>
      <h2 className="font-display text-[18px] font-semibold text-foreground">
        Не удалось загрузить
      </h2>
      <p className="mt-1 max-w-sm text-[13px] text-text-muted">
        Произошла ошибка при загрузке этой страницы профиля. Попробуйте ещё раз
        или вернитесь к настройкам.
      </p>
      {error.digest && (
        <p className="mt-2 rounded-lg bg-surface-tinted px-2.5 py-1 font-mono text-[10px] text-text-muted">
          {error.digest}
        </p>
      )}
      <div className="mt-5 flex gap-2">
        <button
          onClick={reset}
          className="flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-[13px] font-semibold text-white hover:bg-primary/90"
        >
          <RefreshCw size={14} />
          Попробовать снова
        </button>
        <Link
          href="/profile"
          className="flex items-center gap-1.5 rounded-xl border border-border-rest px-4 py-2 text-[13px] font-medium text-text-secondary hover:bg-surface-tinted"
        >
          Профиль
        </Link>
      </div>
    </div>
  )
}
