import { Badge } from '@/components/ui/badge'
import { Clock } from 'lucide-react'

interface ServiceVariantView {
  price: number
}

interface ServiceView {
  id: string
  title: string
  description?: string
  durationMinutes: number
  price: number
  variants?: ServiceVariantView[]
}

interface MasterServicesListProps {
  services: ServiceView[]
}

export function MasterServicesList({ services }: MasterServicesListProps) {
  if (services.length === 0) {
    return <p className="text-center text-muted-foreground py-6">Услуги не добавлены</p>
  }

  return (
    <div className="space-y-2 pb-4">
      {services.map((s) => (
        <div key={s.id} data-testid="master-profile-service-item" className="rounded-2xl border border-border bg-card p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1">
              <p className="font-medium">{s.title}</p>
              {s.description && (
                <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{s.description}</p>
              )}
              <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1.5">
                <Clock size={11} /> {s.durationMinutes} мин
              </p>
            </div>
            {s.variants && s.variants.length > 0 ? (
              <div className="text-right shrink-0">
                <Badge variant="secondary" className="rounded-xl text-sm font-semibold px-2.5">
                  от {Math.min(...s.variants.map(v => v.price))} ₽
                </Badge>
              </div>
            ) : s.price > 0 ? (
              <div className="text-right shrink-0">
                <Badge variant="secondary" className="rounded-xl text-sm font-semibold px-2.5">
                  {s.price} ₽
                </Badge>
              </div>
            ) : null}
          </div>
        </div>
      ))}
    </div>
  )
}
