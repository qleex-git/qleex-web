'use client'

import { MasterCardSkeleton } from './MasterCard'

/* ── Types ────────────────────────────────────────────────────────── */

interface SkeletonGridProps {
  readonly count?: number
}

/* ── Component ────────────────────────────────────────────────────── */

export function SkeletonGrid({ count = 6 }: SkeletonGridProps) {
  return (
    <div className="mx-auto grid max-w-6xl grid-cols-1 gap-5 px-5 sm:grid-cols-2 sm:gap-6 sm:px-8 lg:grid-cols-3">
      {Array.from({ length: count }, (_, i) => (
        <MasterCardSkeleton key={i} />
      ))}
    </div>
  )
}
