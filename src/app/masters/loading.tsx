import { MasterCardSkeleton } from '@/components/shared/MasterCard'

// Route-level loading UI for the catalog. The page is an async server component
// that awaits the masters fetch, so navigation would otherwise block on the
// network with no feedback. This renders a hero + results-grid skeleton
// (same shape as the catalog's own isLoading grid) during that await.
export default function Loading() {
  return (
    <div className="relative mx-auto min-h-dvh max-w-screen-2xl px-5 pt-8 pb-24 sm:px-8 lg:px-12">
      {/* Hero placeholder — title, master count, search, category chips */}
      <div className="h-9 w-56 rounded-lg motion-shimmer sm:w-72" />
      <div className="mt-3 h-4 w-40 rounded-full motion-shimmer" />
      <div className="mt-6 h-12 w-full max-w-xl rounded-full motion-shimmer" />
      <div className="mt-4 flex gap-2 overflow-hidden">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-9 w-24 shrink-0 rounded-full motion-shimmer" />
        ))}
      </div>

      {/* Results grid — same shape as the catalog's isLoading block */}
      <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <MasterCardSkeleton key={i} />
        ))}
      </div>
    </div>
  )
}
