import { MasterCardSkeleton } from '@/components/shared/MasterCard'

// Route-level loading UI: keeps the app shell (bottom nav) painted and shows the
// favorites grid skeleton during the navigation → RSC/chunk load instead of a
// blank flash. Mirrors the page's own isLoading block (heading + 6-card grid).
export default function Loading() {
  return (
    <div className="mx-auto max-w-7xl px-5 pt-8 pb-8 sm:px-8">
      <h1 className="font-display text-[24px] font-semibold text-foreground sm:text-[28px]">
        Избранное
      </h1>
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <MasterCardSkeleton key={i} />
        ))}
      </div>
    </div>
  )
}
