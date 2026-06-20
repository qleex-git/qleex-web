import { Skeleton } from '@/components/ui/skeleton'
import dynamic from 'next/dynamic'
import type { PortfolioPhoto } from '@/types/api'

const PortfolioCarousel = dynamic(
  () => import('@/components/shared/PortfolioCarousel').then(m => ({ default: m.PortfolioCarousel })),
  { ssr: false, loading: () => <div className="space-y-3">
    <Skeleton className="aspect-[4/3] w-full rounded-xl" />
    <div className="flex gap-2">
      {Array.from({ length: 4 }).map((_, i) => (
        <Skeleton key={i} className="aspect-square w-16 rounded-lg" />
      ))}
    </div>
  </div> }
)

interface MasterPortfolioGalleryProps {
  photos: PortfolioPhoto[]
  masterName: string
  masterId: string
  /** Tapped a photo's "Записаться на {услуга}" chip — preselect that service. */
  onBookService?: (serviceId: string) => void
}

export function MasterPortfolioGallery({ photos, masterName, masterId, onBookService }: MasterPortfolioGalleryProps) {
  if (photos.length === 0) return null
  return <PortfolioCarousel photos={photos} masterName={masterName} masterId={masterId} onBookService={onBookService} />
}
