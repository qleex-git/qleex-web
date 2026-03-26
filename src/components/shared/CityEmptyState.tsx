'use client'

import { MapPin } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { track } from '@/lib/analytics'
import { useEffect } from 'react'

type EmptyReason = 'no_supply' | 'no_filter_results'

interface CityEmptyStateProps {
  reason: EmptyReason
  cityName: string
  cityId?: string
  onBrowseAll?: () => void
}

export function CityEmptyState({ reason, cityName, cityId, onBrowseAll }: CityEmptyStateProps) {
  useEffect(() => {
    if (reason === 'no_supply' && cityId) {
      track('city_no_supply_viewed', { cityId, cityName })
    }
  }, [reason, cityId, cityName])

  if (reason === 'no_filter_results') {
    return (
      <div data-testid="empty-filter-results" className="flex flex-col items-center justify-center py-16 text-center">
        <MapPin size={40} className="text-muted-foreground/30 mb-3" />
        <p className="text-base font-semibold text-foreground">Ничего не найдено</p>
        <p className="text-sm text-muted-foreground mt-1 max-w-xs">
          Попробуйте изменить фильтры или поисковый запрос
        </p>
      </div>
    )
  }

  return (
    <div data-testid="empty-no-supply" className="flex flex-col items-center justify-center py-16 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-secondary/50 mb-4">
        <MapPin size={28} className="text-muted-foreground/50" />
      </div>
      <p className="text-base font-semibold text-foreground">
        В городе {cityName} пока нет мастеров
      </p>
      <p className="text-sm text-muted-foreground mt-1.5 max-w-xs">
        Мы работаем над тем, чтобы мастера появились и в вашем городе
      </p>
      {onBrowseAll && (
        <Button
          variant="outline"
          size="sm"
          className="mt-4 rounded-xl"
          onClick={onBrowseAll}
        >
          Посмотреть все города
        </Button>
      )}
    </div>
  )
}
