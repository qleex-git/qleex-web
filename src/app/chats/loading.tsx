import { Skeleton } from '@/components/ui/skeleton'

// Route-level loading UI for the chat inbox: shows the inbox skeleton during
// navigation instead of a blank flash. Mirrors ChatInboxList's shape
// (search + filter tabs + conversation rows).
export default function Loading() {
  return (
    <div className="mx-auto max-w-2xl px-3 pt-8 pb-8 sm:px-6">
      <h1 className="mb-4 px-1 font-display text-2xl font-semibold text-foreground">Чаты</h1>
      <Skeleton className="mb-2 h-10 w-full rounded-xl" />
      <div className="mb-2 flex gap-1.5">
        <Skeleton className="h-7 w-14 rounded-full" />
        <Skeleton className="h-7 w-28 rounded-full" />
        <Skeleton className="h-7 w-16 rounded-full" />
      </div>
      <div className="divide-y divide-border">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex items-center gap-3 py-3">
            <Skeleton className="h-11 w-11 shrink-0 rounded-full" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-48" />
            </div>
            <Skeleton className="h-3 w-10 shrink-0" />
          </div>
        ))}
      </div>
    </div>
  )
}
