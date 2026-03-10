import { Skeleton } from '@/components/ui/skeleton'

export function NotificationItemSkeleton() {
  return (
    <div data-testid="notification-skeleton" className="flex w-full items-start gap-3 px-3 py-3">
      <Skeleton className="h-9 w-9 shrink-0 rounded-lg" />
      <div className="min-w-0 flex-1 space-y-1.5">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-3 w-56" />
      </div>
      <Skeleton className="h-3 w-8 shrink-0" />
    </div>
  )
}
