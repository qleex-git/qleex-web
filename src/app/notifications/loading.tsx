import { NotificationItemSkeleton } from '@/components/shared/NotificationItemSkeleton'

// Route-level loading UI: shows the notifications list skeleton during
// navigation instead of a blank flash. Mirrors the page's own isLoading block
// (heading placeholder + 5-item list).
export default function Loading() {
  return (
    <div className="mx-auto max-w-2xl px-5 pt-8 pb-8 sm:px-8">
      <div className="h-7 w-40 rounded-lg motion-shimmer" />
      <div className="mt-6 space-y-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <NotificationItemSkeleton key={i} />
        ))}
      </div>
    </div>
  )
}
