/**
 * Generic route-level loading skeleton for the master cabinet. Rendered by each
 * master route's `loading.tsx` so navigation shows an instant shimmer (matching
 * the pages' own in-component skeleton style) while the segment's JS + data load,
 * instead of the previous page hanging with no feedback. Purely decorative.
 */
export function MasterPageSkeleton() {
  return (
    <div className="space-y-6" aria-hidden="true">
      {/* PageHeader placeholder — title + subtitle */}
      <div className="space-y-2">
        <div className="h-7 w-48 rounded-lg motion-shimmer" />
        <div className="h-4 w-64 max-w-full rounded-full motion-shimmer" />
      </div>
      {/* Content — card / list rows (fits both the card grids and list pages) */}
      <div className="space-y-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-24 rounded-2xl motion-shimmer" />
        ))}
      </div>
    </div>
  )
}
