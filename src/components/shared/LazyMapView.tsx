import dynamic from 'next/dynamic'

function MapSkeleton({ className }: { className?: string }) {
  return (
    <div className={`flex items-center justify-center rounded-2xl bg-surface-tinted animate-pulse ${className ?? 'h-48'}`}>
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" className="text-muted-foreground/30">
        <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z" fill="currentColor" />
      </svg>
    </div>
  )
}

export const LazyMapView = dynamic(
  () => import('./MapView').then((m) => ({ default: m.MapView })),
  { ssr: false, loading: () => <MapSkeleton /> },
)

export const LazyMapViewFull = dynamic(
  () => import('./MapView').then((m) => ({ default: m.MapView })),
  { ssr: false, loading: () => <MapSkeleton className="h-[70dvh]" /> },
)
