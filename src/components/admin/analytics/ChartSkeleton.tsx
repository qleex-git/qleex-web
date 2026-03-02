import { Skeleton } from '@/components/ui/skeleton'

export function ChartSkeleton({ height = 300 }: { height?: number }) {
  return (
    <div className="w-full" style={{ height }}>
      <Skeleton className="h-full w-full rounded-xl" />
    </div>
  )
}
