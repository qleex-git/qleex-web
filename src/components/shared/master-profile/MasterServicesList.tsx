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
    return <p className="text-center text-text-muted py-6">Услуги не добавлены</p>
  }

  return (
    <div className="space-y-3 pb-4">
      {services.map((s) => (
        <div
          key={s.id}
          data-testid="master-profile-service-item"
          className="rounded-2xl border border-rest bg-white p-4 cursor-pointer transition-all hover:shadow-md hover:bg-surface-tinted"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0">
              <p className="font-display font-semibold text-foreground">{s.title}</p>
              {s.description && (
                <p className="text-sm text-text-secondary mt-1 line-clamp-2">{s.description}</p>
              )}
              <p className="text-xs text-text-muted flex items-center gap-1 mt-2">
                <Clock size={12} /> {s.durationMinutes} мин
              </p>
            </div>
            <div className="shrink-0 text-right">
              {s.variants && s.variants.length > 0 ? (
                <span className="font-display font-bold text-primary text-base">
                  от {Math.min(...s.variants.map(v => v.price))} ₽
                </span>
              ) : s.price > 0 ? (
                <span className="font-display font-bold text-primary text-base">
                  {s.price} ₽
                </span>
              ) : null}
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}
