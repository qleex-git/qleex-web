import Link from 'next/link'
import { Skeleton } from '@/components/ui/skeleton'

/* ── Loading skeleton ──────────────────────────────────────────────── */

export function MasterProfileSkeleton() {
  return (
    <div className="min-h-screen bg-surface-base">
      {/* Hero skeleton */}
      <Skeleton className="h-72 w-full rounded-none sm:h-80 lg:h-[420px]" />

      {/* Profile info skeleton */}
      <div className="-mt-12 mx-auto max-w-4xl px-5 sm:px-8 lg:px-0">
        <div className="flex items-end gap-4">
          <Skeleton className="h-[88px] w-[88px] shrink-0 rounded-full border-[3px] border-white sm:h-24 sm:w-24" />
          <div className="space-y-2 pb-1">
            <Skeleton className="h-5 w-20 rounded-full" />
          </div>
        </div>
        <div className="mt-4 space-y-2">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-3/4" />
        </div>
      </div>

      {/* Trust bar skeleton */}
      <div className="mx-auto mt-5 flex max-w-4xl gap-2 px-5 sm:px-8 lg:px-0">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-9 w-32 shrink-0 rounded-full" />
        ))}
      </div>

      <div className="mx-auto max-w-4xl lg:flex lg:gap-8 lg:pt-6">
        <div className="flex-1">
          {/* Button skeleton */}
          <div className="mt-6 px-5 sm:px-8 lg:px-0">
            <Skeleton className="h-12 w-full rounded-full" />
          </div>

          {/* Tab skeleton */}
          <div className="mt-4 flex gap-2 px-5 sm:px-8 lg:px-0">
            <Skeleton className="h-9 w-20 rounded-full" />
            <Skeleton className="h-9 w-24 rounded-full" />
            <Skeleton className="h-9 w-20 rounded-full" />
          </div>

          {/* Content skeleton */}
          <div className="mt-6 space-y-3 px-5 sm:px-8 lg:px-0">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-24 w-full rounded-2xl" />
            ))}
          </div>
        </div>

        {/* Sidebar skeleton — desktop only */}
        <div className="hidden w-[320px] shrink-0 lg:block">
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      </div>
    </div>
  )
}

/* ── Not found ─────────────────────────────────────────────────────── */

export function MasterNotFound() {
  return (
    <div
      data-testid="master-profile-not-found"
      className="flex min-h-[60vh] flex-col items-center justify-center px-5 text-center"
    >
      <p className="font-display text-lg text-foreground">Мастер не найден</p>
      <p className="mt-2 text-sm text-text-muted">
        Возможно, профиль был удалён или перемещён
      </p>
      <Link
        href="/masters"
        className="mt-4 rounded-full bg-primary px-6 py-2.5 text-sm font-bold text-white transition-transform hover:scale-[1.03]"
      >
        К каталогу мастеров
      </Link>
    </div>
  )
}
